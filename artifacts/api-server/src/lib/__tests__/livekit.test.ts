import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { createServer, type Server } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { Readable } from "node:stream";
import { before, after, test } from "node:test";
import express from "express";
import nock from "nock";
import { WebSocket } from "ws";
import { AccessToken, EgressInfo, TrackInfo, TrackType, TrackSource } from "livekit-server-sdk";
import { and, eq, inArray } from "drizzle-orm";
import {
  db, pool, accounts, lawyers, consultations, callRecordingConsents,
  callRecordingSessions, callRecordingTracks, livekitAudioCaptures, aiUsageDaily,
} from "@workspace/db";
import { audioTrackEgressRequest } from "../livekit-provider";
import { startAudioCapture, storeEgressEvent, isExpectedAudioEgress } from "../livekit-recording-lifecycle";
import { attachLivekitAudioReceiver } from "../livekit-audio-receiver";
import { verifyAudioStreamUrl } from "../livekit-audio-auth";
import { SpeechPcmTransform, pcmToWav } from "../livekit-audio-format";
import { ObjectStorageService, ObjectNotFoundError } from "../objectStorage";
import { processCallRecordingQueue } from "../call-recordings";
import { livekitWebhook } from "../livekit-webhook";

assert.equal(process.env.NODE_ENV, "test");
const prefix = `livekit-test-${randomUUID()}`;
const clientId = `${prefix}-client`;
const lawyerId = `${prefix}-lawyer`;
const profileId = `${prefix}-profile`;
let server: Server;
let base: string;
let root: string;
before(async () => {
  root = await mkdtemp(join(tmpdir(), "livekit-audio-test-"));
  Object.assign(process.env, {
    LIVEKIT_CALLS_ENABLED: "true", LIVEKIT_RECORDING_ENABLED: "true",
    LIVEKIT_URL: "wss://fixture.livekit.test", LIVEKIT_API_KEY: "synthetic-livekit-key",
    LIVEKIT_API_SECRET: "synthetic-livekit-secret-123456789",
    LIVEKIT_AUDIO_STREAM_SECRET: "synthetic-audio-relay-secret-123456789",
    APP_PUBLIC_URL: "https://example.test", OBJECT_STORAGE_PROVIDER: "local", LOCAL_OBJECT_STORAGE_DIR: root,
  });
  nock.disableNetConnect(); nock.enableNetConnect("127.0.0.1");
  await db.insert(accounts).values([
    { id: clientId, email: `${clientId}@example.test`, name: "Synthetic client" },
    { id: lawyerId, email: `${lawyerId}@example.test`, name: "Synthetic lawyer", role: "lawyer" },
  ]);
  await db.insert(lawyers).values({
    id: profileId, ownerId: lawyerId, name: "Synthetic advocate", title: "Fixture", bio: "Test",
    practiceAreas: ["Civil Law"], languages: ["English"], experienceYears: 1, barCouncil: "Test",
    enrollmentNumber: prefix, fee: 100, city: "Test", availability: [0, 1, 2, 3, 4, 5, 6], approvalStatus: "approved",
  });
  const app = express();
  app.post("/events", express.raw({ type: ["application/json", "application/webhook+json"] }), livekitWebhook);
  server = createServer(app);
  attachLivekitAudioReceiver(server);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
after(async () => {
  nock.cleanAll(); nock.enableNetConnect();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await db.delete(consultations).where(eq(consultations.lawyerId, profileId));
  await db.delete(lawyers).where(eq(lawyers.id, profileId));
  await db.delete(accounts).where(inArray(accounts.id, [clientId, lawyerId]));
  await rm(root, { recursive: true, force: true });
  await pool.end();
});
async function fixture() {
  const id = randomUUID();
  const room = `consultation-${randomUUID()}`;
  const [c] = await db.insert(consultations).values({
    id, userId: clientId, lawyerId: profileId, topic: "Synthetic call only", mode: "call",
    package: "consultation_only", status: "booked", paymentStatus: "paid", fee: 100,
    startsAt: new Date(Date.now() - 60_000).toISOString(), endsAt: new Date(Date.now() + 20 * 60_000).toISOString(),
    callRoomSid: room, callProvider: "livekit", callRecordingMode: "recorded",
  }).returning();
  for (const userId of [clientId, lawyerId]) await db.insert(callRecordingConsents).values({
    id: randomUUID(), consultationId: id, userId, consent: true, policyVersion: "call-recording-consent-livekit-v1",
  });
  const [session] = await db.insert(callRecordingSessions).values({
    id: randomUUID(), consultationId: id, roomSid: room, provider: "livekit",
  }).returning();
  return { c, room, session };
}
function microphone() {
  return new TrackInfo({ sid: `TR_${randomUUID()}`, type: TrackType.AUDIO, source: TrackSource.MICROPHONE });
}
async function capture(f: Awaited<ReturnType<typeof fixture>>, identity = clientId) {
  const track = microphone();
  let request: Record<string, any> = {};
  const egressId = `EG_${randomUUID()}`;
  const provider = nock("https://fixture.livekit.test").post("/twirp/livekit.Egress/StartEgress")
    .reply(200, async (incoming) => {
      request = await incoming.json() as Record<string, any>;
      return { egressId, roomName: f.room, status: "EGRESS_ACTIVE", egress: request };
    });
  await startAudioCapture(f.room, identity, track);
  assert.ok(provider.isDone());
  assert.ok(request.outputs, `Unexpected synthetic request shape: ${Object.keys(request).join(",")}`);
  assert.equal(request.media.videoTrackId, undefined);
  assert.equal(request.media.audio.routes[0].trackId, track.sid);
  assert.equal(request.outputs[0].stream.protocol, "WEBSOCKET");
  const [row] = await db.select().from(livekitAudioCaptures)
    .where(and(eq(livekitAudioCaptures.sessionId, f.session.id), eq(livekitAudioCaptures.trackSid, track.sid)));
  assert.ok(row);
  const url = new URL(request.outputs[0].stream.urls[0]);
  const info = EgressInfo.fromJson({ egressId, roomName: f.room, status: "EGRESS_COMPLETE", egress: request });
  return { row, url, info, track };
}
function socket(url: URL) {
  return new WebSocket(`${base.replace("http:", "ws:")}${url.pathname}${url.search}`);
}
async function rejectedSocket(url: URL) {
  const ws = socket(url);
  await new Promise<void>((resolve, reject) => {
    ws.on("unexpected-response", (_req, response) => {
      assert.equal(response.statusCode, 403); response.resume(); ws.terminate(); resolve();
    });
    ws.on("error", () => undefined);
    ws.on("open", () => { ws.terminate(); reject(new Error("Unauthorized stream accepted")); });
  });
}
async function waitForStatus(id: string, status: string) {
  for (let i = 0; i < 150; i++) {
    const [row] = await db.select().from(livekitAudioCaptures).where(eq(livekitAudioCaptures.id, id));
    if (row.status === status) return row;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(`Capture did not reach ${status}`);
}
async function sendAudio(url: URL) {
  const ws = socket(url);
  await once(ws, "open");
  const bytes = Buffer.alloc(12 * 800);
  for (let i = 0; i < bytes.length; i += 2) bytes.writeInt16LE(600, i);
  ws.send(bytes.subarray(0, 121)); // exercise split sample boundaries
  ws.send(bytes.subarray(121));
  ws.close(1000);
  await once(ws, "close");
}

test("only one audio track is selected; video/composite egress is rejected", async () => {
  const req = audioTrackEgressRequest("room", "TR_test", "wss://example.test/api/communications/livekit-audio");
  const info = new EgressInfo({ roomName: "room", request: { case: "egress", value: req } });
  assert.equal(isExpectedAudioEgress(info, { trackSid: "TR_test" }, "room"), true);
  req.source = { case: "media", value: { ...req.source.value!, video: { case: "videoTrackId", value: "TR_camera" } } as any };
  assert.equal(isExpectedAudioEgress(info, { trackSid: "TR_test" }, "room"), false);
  const f = await fixture();
  await startAudioCapture(f.room, clientId, new TrackInfo({ sid: "TR_camera", type: TrackType.VIDEO, source: TrackSource.CAMERA }));
  await startAudioCapture(f.room, "unrelated-user", microphone());
  const rows = await db.select().from(livekitAudioCaptures).where(eq(livekitAudioCaptures.sessionId, f.session.id));
  assert.equal(rows.length, 0);
});
test("streaming downmix preserves sample framing and creates a valid mono WAV", async () => {
  const transform = new SpeechPcmTransform();
  const pcm = Buffer.alloc(24);
  for (let at = 0; at < pcm.length; at += 2) pcm.writeInt16LE(600, at);
  Readable.from([pcm.subarray(0, 5), pcm.subarray(5, 17), pcm.subarray(17)]).pipe(transform);
  const result: Buffer[] = [];
  for await (const chunk of transform) result.push(chunk);
  const output = Buffer.concat(result);
  assert.equal(output.length, 4);
  assert.equal(output.readInt16LE(0), 600);
  const wav = pcmToWav(output);
  assert.equal(wav.toString("ascii", 0, 4), "RIFF");
  assert.equal(wav.readUInt32LE(24), 16000);
  assert.equal(wav.readUInt16LE(22), 1);
});
test("both speakers' signed audio streams persist, transcribe, and are deleted", async () => {
  const f = await fixture();
  const client = await capture(f);
  const lawyer = await capture(f, lawyerId);
  const tampered = new URL(client.url); tampered.searchParams.set("capture", randomUUID());
  assert.equal(verifyAudioStreamUrl(tampered), null);
  await rejectedSocket(tampered);
  for (const exportTrack of [client, lawyer]) {
    // Duplicate track event cannot start another Egress.
    await startAudioCapture(f.room, exportTrack.row.participantId, exportTrack.track);
    await sendAudio(exportTrack.url);
    await waitForStatus(exportTrack.row.id, "stored");
    await rejectedSocket(exportTrack.url); // one use, including after disconnect
    await storeEgressEvent(exportTrack.info);
    await storeEgressEvent(exportTrack.info); // duplicate completed webhook
    await waitForStatus(exportTrack.row.id, "complete");
  }
  await db.update(callRecordingSessions).set({
    inventoryComplete: true, roomEndedAt: new Date().toISOString(), status: "processing",
  }).where(eq(callRecordingSessions.id, f.session.id));
  const calls: Buffer[] = [];
  await processCallRecordingQueue(2, { sessionIds: [f.session.id], transcribe: async (audio) => {
    calls.push(audio);
    return { text: "Synthetic words", languageCode: "en", words: [{ text: "Synthetic words", startSeconds: 0, endSeconds: 0.04 }] };
  } });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].toString("ascii", 0, 4), "RIFF");
  const [usage] = await db.select().from(aiUsageDaily).where(and(
    eq(aiUsageDaily.accountId, lawyerId), eq(aiUsageDaily.provider, "elevenlabs"),
  ));
  const expectedSeconds = calls.reduce((total, wav) =>
    total + Math.round(wav.readUInt32LE(40) / wav.readUInt32LE(28) * 1000) / 1000, 0);
  assert.ok(expectedSeconds > 0 && expectedSeconds < 1, "fixture retains fractional audio seconds");
  assert.equal(usage.audioUsageRequests, 2, "each submitted participant track is counted");
  assert.equal(usage.audioSeconds, expectedSeconds, "usage measures submitted PCM, not truncated queue durations");
  for (const exportTrack of [client, lawyer]) {
    await waitForStatus(exportTrack.row.id, "deleted");
    await assert.rejects(new ObjectStorageService().getObjectEntityFile(exportTrack.row.objectPath), ObjectNotFoundError);
  }
  const [finished] = await db.select().from(callRecordingSessions).where(eq(callRecordingSessions.id, f.session.id));
  assert.equal(finished.status, "ready");
  assert.match(finished.generatedTranscript, /Client/);
  assert.match(finished.generatedTranscript, /Lawyer/);
});
test("withdrawal before finalization discards audio and never queues transcription", async () => {
  const f = await fixture();
  const item = await capture(f);
  const ws = socket(item.url); await once(ws, "open");
  ws.send(Buffer.alloc(12 * 800));
  await db.update(consultations).set({ callRecordingMode: "unrecorded" }).where(eq(consultations.id, f.c.id));
  ws.close(1000); await once(ws, "close");
  await waitForStatus(item.row.id, "deleted");
  await storeEgressEvent(item.info);
  const tracks = await db.select().from(callRecordingTracks).where(eq(callRecordingTracks.sessionId, f.session.id));
  assert.equal(tracks.length, 0);
  await assert.rejects(new ObjectStorageService().getObjectEntityFile(item.row.objectPath), ObjectNotFoundError);
});
test("missing mutual consent blocks export; expired relay URLs cannot claim a capture", async () => {
  const f = await fixture();
  await db.update(callRecordingConsents).set({ consent: false }).where(and(
    eq(callRecordingConsents.consultationId, f.c.id), eq(callRecordingConsents.userId, lawyerId)));
  await startAudioCapture(f.room, clientId, microphone());
  assert.equal((await db.select().from(livekitAudioCaptures).where(eq(livekitAudioCaptures.sessionId, f.session.id))).length, 0);
  const unrecorded = await fixture();
  const item = await capture(unrecorded);
  const expired = new URL(item.url); expired.searchParams.set("expires", String(Date.now() - 1));
  await rejectedSocket(expired);
  assert.equal(verifyAudioStreamUrl(item.url, Number(item.url.searchParams.get("expires")) + 1), null);
});
test("a provider failure cannot turn stored partial audio into a successful transcript", async () => {
  const f = await fixture();
  const item = await capture(f);
  await sendAudio(item.url); await waitForStatus(item.row.id, "stored");
  item.info.status = 4; // EGRESS_FAILED
  item.info.error = "synthetic upstream interruption";
  await storeEgressEvent(item.info);
  const [row] = await db.select().from(livekitAudioCaptures).where(eq(livekitAudioCaptures.id, item.row.id));
  assert.equal(row.status, "failed");
  const tracks = await db.select().from(callRecordingTracks).where(eq(callRecordingTracks.sessionId, f.session.id));
  assert.equal(tracks.length, 0);
});
test("webhooks require a valid signature over the exact raw body", async () => {
  const body = JSON.stringify({ event: "room_started", room: { name: "not-an-app-room" } });
  const token = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET, { ttl: 60 });
  token.sha256 = createHash("sha256").update(body).digest("base64");
  const authorization = await token.toJwt();
  const post = (raw: string, header?: string) => fetch(`${base}/events`, {
    method: "POST", headers: { "content-type": "application/webhook+json", ...(header ? { Authorization: header } : {}) },
    body: raw,
  });
  assert.equal((await post(body)).status, 403);
  assert.equal((await post(body, authorization)).status, 204);
  assert.equal((await post(body + " ", authorization)).status, 403);
});
