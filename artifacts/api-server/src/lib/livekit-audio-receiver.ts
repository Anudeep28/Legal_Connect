import type { Server } from "node:http";
import { statfs } from "node:fs/promises";
import { PassThrough } from "node:stream";
import { and, eq } from "drizzle-orm";
import { WebSocketServer, type WebSocket } from "ws";
import { db, livekitAudioCaptures } from "@workspace/db";
import { ObjectStorageService } from "./objectStorage";
import { AUDIO_STREAM_PATH, verifyAudioStreamUrl } from "./livekit-audio-auth";
import { SpeechPcmTransform } from "./livekit-audio-format";
import { callRecordingEnabled } from "./communication-config";
import { recordingAllowed, finalizeCapture, deleteLivekitAudio } from "./livekit-recording-lifecycle";
import { logger } from "./logger";

const MAX_STORED_BYTES = 80 * 1024 * 1024;
const active = new Map<string, WebSocket>();
export function attachLivekitAudioReceiver(server: Server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024, perMessageDeflate: false });
  server.on("upgrade", (req, socket, head) => {
    const handle = async () => {
      const url = new URL(req.url || "/", "https://internal.invalid");
      if (url.pathname !== AUDIO_STREAM_PATH) { socket.destroy(); return; }
      const id = verifyAudioStreamUrl(url);
      if (!id || !callRecordingEnabled() || active.size >= 8 || active.has(id)) {
        socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n"); return;
      }
      const [capture] = await db.select().from(livekitAudioCaptures).where(eq(livekitAudioCaptures.id, id));
      const allowed = capture ? await recordingAllowed(capture.sessionId) : null;
      if (!capture || capture.status !== "starting" || !allowed ||
        new Date(allowed.c.endsAt).getTime() <= Date.now()) {
        socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n"); return;
      }
      if (process.env.OBJECT_STORAGE_PROVIDER === "local") {
        const fs = await statfs(process.env.LOCAL_OBJECT_STORAGE_DIR!);
        if (fs.bavail * fs.bsize < 1024 * 1024 * 1024) {
          socket.end("HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n"); return;
        }
      }
      // Durable compare-and-set makes the receiver URL one-use, including across
      // multiple API processes. The signed URL is never sent to the browser.
      const [claimed] = await db.update(livekitAudioCaptures).set({
        status: "receiving", startedAt: new Date().toISOString(),
      }).where(and(eq(livekitAudioCaptures.id, id), eq(livekitAudioCaptures.status, "starting"))).returning();
      if (!claimed || socket.destroyed) { socket.destroy(); return; }
      wss.handleUpgrade(req, socket, head, (ws) => {
        active.set(id, ws);
        const input = new PassThrough({ highWaterMark: 256 * 1024 });
        const convert = new SpeechPcmTransform();
        input.pipe(convert);
        input.on("error", (error) => convert.destroy(error));
        let failed = false;
        let received = 0;
        let lastMessage = Date.now();
        let checking = false;
        const fail = () => {
          failed = true;
          input.destroy(new Error("audio_stream_interrupted"));
          ws.terminate();
        };
        const stored = new ObjectStorageService().writeObjectEntityFromStream(
          claimed.objectPath, convert, "application/octet-stream", MAX_STORED_BYTES);
        // Observe immediately; otherwise a disk failure could reject before close.
        void stored.catch(fail);
        input.on("drain", () => ws.resume());
        ws.on("message", (raw, binary) => {
          lastMessage = Date.now();
          if (!binary) {
            // Only provider mute status is allowed, never parse text as audio.
            try {
              const event = JSON.parse(raw.toString());
              if (typeof event.muted !== "boolean") fail();
            } catch { fail(); }
            return;
          }
          const bytes = Buffer.isBuffer(raw) ? raw : Buffer.from(raw as ArrayBuffer);
          received += bytes.length;
          if (received > MAX_STORED_BYTES * 6 || input.writableLength > 2 * 1024 * 1024) { fail(); return; }
          if (!input.write(bytes)) ws.pause();
        });
        ws.on("error", fail);
        ws.on("pong", () => { lastMessage = Date.now(); });
        const timer = setInterval(() => {
          if (checking) return;
          checking = true;
          void (async () => {
            if (!callRecordingEnabled() || Date.now() > new Date(allowed.c.endsAt).getTime() ||
              Date.now() - lastMessage > 60_000 || !await recordingAllowed(capture.sessionId)) { fail(); return; }
            await db.update(livekitAudioCaptures).set({ updatedAt: new Date().toISOString() })
              .where(and(eq(livekitAudioCaptures.id, id), eq(livekitAudioCaptures.status, "receiving")));
            ws.ping();
          })().catch(fail).finally(() => { checking = false; });
        }, 5000);
        timer.unref();
        ws.once("close", (code) => {
          active.delete(id);
          clearInterval(timer);
          if (code !== 1000 && code !== 1005) failed = true;
          if (failed) input.destroy(new Error("audio_stream_interrupted"));
          else input.end();
          void (async () => {
            try {
              const bytes = await stored;
              if (failed || !await recordingAllowed(claimed.sessionId)) throw new Error("audio_stream_interrupted");
              const [saved] = await db.update(livekitAudioCaptures).set({
                status: "stored", bytes, endedAt: new Date().toISOString(),
              }).where(and(eq(livekitAudioCaptures.id, id), eq(livekitAudioCaptures.status, "receiving"))).returning();
              if (!saved) throw new Error("audio_state_changed");
              await finalizeCapture(id);
            } catch {
              await db.update(livekitAudioCaptures).set({
                status: "failed", error: "audio_interrupted", endedAt: new Date().toISOString(),
              }).where(eq(livekitAudioCaptures.id, id));
              await deleteLivekitAudio(id);
            }
          })().catch(() => logger.error({ captureId: id }, "Audio stream finalization will retry"));
        });
      });
    };
    void handle().catch(() => { socket.destroy(); });
  });
  return wss;
}
export function stopActiveAudio(captureIds: string[]) {
  for (const id of captureIds) active.get(id)?.terminate();
}
