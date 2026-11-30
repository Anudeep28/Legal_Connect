import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { EgressStatus, TrackType, TrackSource, type EgressInfo, type TrackInfo } from "livekit-server-sdk";
import {
  db, consultations, lawyers, accounts, callRecordingConsents, callRecordingSessions,
  callRecordingTracks, livekitAudioCaptures,
} from "@workspace/db";
import { callsEnabled, callRecordingEnabled, publicAppUrl, LIVEKIT_RECORDING_CONSENT_VERSION } from "./communication-config";
import { AUDIO_STREAM_PATH } from "./livekit-audio-auth";
import { audioTrackEgressRequest, livekitEgress, livekitRooms, providerNotFound } from "./livekit-provider";
import { audioStreamUrl } from "./livekit-audio-auth";
import { ObjectStorageService, ObjectNotFoundError } from "./objectStorage";
import { pcmToWav } from "./livekit-audio-format";
import { logger } from "./logger";

type Capture = typeof livekitAudioCaptures.$inferSelect;
const RETENTION_MS = 24 * 60 * 60_000;
export async function recordingAllowed(sessionId: string) {
  const [session] = await db.select().from(callRecordingSessions).where(eq(callRecordingSessions.id, sessionId));
  if (!session || session.provider !== "livekit") return null;
  const [c] = await db.select().from(consultations).where(eq(consultations.id, session.consultationId));
  const [lawyer] = c ? await db.select().from(lawyers).where(eq(lawyers.id, c.lawyerId)) : [];
  if (!c || !lawyer?.ownerId || c.callRecordingMode !== "recorded" || c.status === "cancelled" ||
    session.status === "withdrawn" || Date.now() - new Date(session.createdAt).getTime() >= RETENTION_MS) return null;
  const choices = await db.select().from(callRecordingConsents).where(eq(callRecordingConsents.consultationId, c.id));
  if (!choices.some((x) => x.userId === c.userId && x.consent && x.policyVersion === LIVEKIT_RECORDING_CONSENT_VERSION) ||
    !choices.some((x) => x.userId === lawyer.ownerId && x.consent && x.policyVersion === LIVEKIT_RECORDING_CONSENT_VERSION)) return null;
  return { session, c, lawyer };
}
export function isExpectedAudioEgress(info: EgressInfo, capture: Pick<Capture, "trackSid">, room: string) {
  if (info.roomName !== room || info.request.case !== "egress") return false;
  const req = info.request.value;
  if (req.roomName !== room || req.source.case !== "media" || req.source.value.video.case ||
    req.source.value.data || req.source.value.audio?.captureAll ||
    req.source.value.audio?.routes.length !== 1 || req.outputs.length !== 1) return false;
  const route = req.source.value.audio.routes[0]!;
  const out = req.outputs[0]!.config;
  if (!(route.match.case === "trackId" && route.match.value === capture.trackSid && !route.exclude &&
    route.channel === 0 && out.case === "stream" && out.value.protocol === 3 && out.value.urls.length === 1 &&
    out.value.destinations.length === 0)) return false;
  try {
    const destination = new URL(out.value.urls[0]!);
    // LiveKit redacts query VALUES in EgressInfo. Validate the stable destination
    // here; the actual receiver separately verifies the unredacted HMAC.
    return destination.origin === publicAppUrl()?.replace("https:", "wss:") &&
      destination.pathname === AUDIO_STREAM_PATH && !destination.username && !destination.password;
  } catch { return false; }
}
export async function auditLivekitRoom(room: string, shouldRecord: boolean) {
  const egresses = await livekitEgress().listEgress({ roomName: room, active: true });
  for (const info of egresses) {
    let [capture] = await db.select().from(livekitAudioCaptures).where(eq(livekitAudioCaptures.egressId, info.egressId));
    if (!capture && shouldRecord) {
      await storeEgressEvent(info); // Recover a StartEgress response/webhook race.
      [capture] = await db.select().from(livekitAudioCaptures).where(eq(livekitAudioCaptures.egressId, info.egressId));
    }
    if (!shouldRecord || !capture || !isExpectedAudioEgress(info, capture, room) ||
      !await recordingAllowed(capture.sessionId)) {
      await livekitEgress().stopEgress(info.egressId);
      await livekitRooms().deleteRoom(room);
      throw new Error("unexpected_recording");
    }
  }
}
export async function startAudioCapture(room: string, identity: string, track: TrackInfo) {
  // Never export camera/screen/video, even if a signed webhook supplies one.
  if (!callRecordingEnabled() || track.type !== TrackType.AUDIO || track.source !== TrackSource.MICROPHONE) return;
  const [session] = await db.select().from(callRecordingSessions)
    .where(and(eq(callRecordingSessions.roomSid, room), eq(callRecordingSessions.provider, "livekit")));
  if (!session || session.roomEndedAt) return;
  const allowed = await recordingAllowed(session.id);
  if (!allowed || !callsEnabled() || allowed.c.status !== "booked" ||
    Date.now() >= new Date(allowed.c.endsAt).getTime()) return;
  const speaker = identity === allowed.c.userId ? "client" : identity === allowed.lawyer.ownerId ? "lawyer" : null;
  if (!speaker) return;
  const active = await db.select().from(accounts).where(inArray(accounts.id, [allowed.c.userId, allowed.lawyer.ownerId!]));
  if (active.length !== 2 || active.some((a) => a.status !== "active") || allowed.lawyer.approvalStatus !== "approved") return;
  const id = randomUUID();
  const [capture] = await db.insert(livekitAudioCaptures).values({
    id, sessionId: session.id, participantId: identity, speaker, trackSid: track.sid,
    objectPath: `/objects/call-audio/${id}`,
  }).onConflictDoNothing({ target: [livekitAudioCaptures.sessionId, livekitAudioCaptures.trackSid] }).returning();
  if (!capture) return; // Duplicate webhook/reconciliation: never start twice.
  const expires = Math.min(Date.now() + 2 * 60 * 60_000, new Date(allowed.c.endsAt).getTime() + 60_000);
  try {
    const info = await livekitEgress().startEgress(audioTrackEgressRequest(room, track.sid, audioStreamUrl(id, expires)));
    await db.update(livekitAudioCaptures).set({ egressId: info.egressId })
      .where(eq(livekitAudioCaptures.id, id));
    if (!isExpectedAudioEgress(info, capture, room) || !await recordingAllowed(session.id) || !callRecordingEnabled()) {
      await livekitEgress().stopEgress(info.egressId);
      throw new Error("recording_consent_changed");
    }
  } catch {
    // A timed-out start may have succeeded. The persisted intent lets the
    // reconciler find and stop that egress; do not issue another start.
    await db.update(livekitAudioCaptures).set({ error: "egress_start_uncertain" }).where(eq(livekitAudioCaptures.id, id));
    await db.update(callRecordingSessions).set({ processingError: "recording_interrupted" }).where(eq(callRecordingSessions.id, session.id));
    logger.warn({ captureId: id }, "Audio export could not be confirmed; reconciliation will retry");
  }
}
export async function stopPublishedAudio(room: string, trackSid: string) {
  const captures = await db.select({ capture: livekitAudioCaptures }).from(livekitAudioCaptures)
    .innerJoin(callRecordingSessions, eq(livekitAudioCaptures.sessionId, callRecordingSessions.id))
    .where(and(eq(callRecordingSessions.roomSid, room), eq(livekitAudioCaptures.trackSid, trackSid)));
  for (const { capture } of captures) {
    if (capture.egressId && !capture.providerEndedAt) {
      try { await livekitEgress().stopEgress(capture.egressId); }
      catch (error) { if (!providerNotFound(error)) throw error; }
    }
  }
}
export async function storeEgressEvent(info: EgressInfo) {
  let [capture] = await db.select().from(livekitAudioCaptures).where(eq(livekitAudioCaptures.egressId, info.egressId));
  // Egress callback can beat the StartEgress response. Match the signed event's
  // exact selected track to the durable intent (room+track is unique).
  if (!capture && info.request.case === "egress" && info.request.value.source.case === "media") {
    const route = info.request.value.source.value.audio?.routes[0];
    if (route?.match.case === "trackId") {
      const [session] = await db.select().from(callRecordingSessions)
        .where(and(eq(callRecordingSessions.provider, "livekit"), eq(callRecordingSessions.roomSid, info.roomName)));
      if (session) {
        [capture] = await db.select().from(livekitAudioCaptures).where(and(
          eq(livekitAudioCaptures.sessionId, session.id), eq(livekitAudioCaptures.trackSid, route.match.value)));
        if (capture && (!capture.egressId || capture.egressId === info.egressId)) {
          await db.update(livekitAudioCaptures).set({ egressId: info.egressId }).where(eq(livekitAudioCaptures.id, capture.id));
        } else capture = undefined as unknown as Capture;
      }
    }
  }
  if (!capture || !isExpectedAudioEgress(info, capture, info.roomName)) {
    // Only act on rooms owned by this app, never arbitrary project rooms.
    const [owned] = await db.select().from(consultations).where(and(
      eq(consultations.callProvider, "livekit"), eq(consultations.callRoomSid, info.roomName)));
    if (owned) {
      if (info.status < EgressStatus.EGRESS_COMPLETE) await livekitEgress().stopEgress(info.egressId);
      await livekitRooms().deleteRoom(info.roomName).catch((error) => { if (!providerNotFound(error)) throw error; });
    }
    return;
  }
  if (info.status < EgressStatus.EGRESS_COMPLETE) return;
  const ok = info.status === EgressStatus.EGRESS_COMPLETE && !info.error && !info.errorCode;
  await db.update(livekitAudioCaptures).set({
    providerEndedAt: new Date().toISOString(),
    ...(ok ? {} : { error: "egress_failed", status: "failed" as const }),
  }).where(eq(livekitAudioCaptures.id, capture.id));
  await finalizeCapture(capture.id);
}
export async function finalizeCapture(id: string) {
  const [capture] = await db.select().from(livekitAudioCaptures).where(eq(livekitAudioCaptures.id, id));
  if (!capture || !["stored", "complete"].includes(capture.status) || !capture.providerEndedAt) return;
  const allowed = await recordingAllowed(capture.sessionId);
  if (!allowed || capture.error) {
    await discardCapture(capture);
    return;
  }
  await db.transaction(async (tx) => {
    // Serialize transcript queue insertion against consent withdrawal.
    const [current] = await tx.select().from(consultations).where(eq(consultations.id, allowed.c.id)).for("update");
    if (current?.callRecordingMode !== "recorded") return;
    await tx.insert(callRecordingTracks).values({
      id: randomUUID(), sessionId: capture.sessionId, recordingSid: capture.id,
      participantId: capture.participantId, speaker: capture.speaker, trackSid: capture.trackSid,
      durationSeconds: Math.floor(capture.bytes / 32000),
      mediaOffsetMs: Math.max(0, new Date(capture.startedAt!).getTime() - new Date(allowed.session.createdAt).getTime()),
    }).onConflictDoNothing({ target: callRecordingTracks.recordingSid });
    await tx.update(livekitAudioCaptures).set({ status: "complete" }).where(eq(livekitAudioCaptures.id, id));
  });
}
export async function deleteLivekitAudio(id: string) {
  const [capture] = await db.select().from(livekitAudioCaptures).where(eq(livekitAudioCaptures.id, id));
  if (!capture) throw new Error("audio_capture_missing");
  try { await (await new ObjectStorageService().getObjectEntityFile(capture.objectPath)).delete(); }
  catch (error) { if (!(error instanceof ObjectNotFoundError)) throw error; }
  await db.update(livekitAudioCaptures).set({ status: "deleted" }).where(eq(livekitAudioCaptures.id, id));
}
export async function readLivekitAudio(id: string) {
  const [capture] = await db.select().from(livekitAudioCaptures).where(eq(livekitAudioCaptures.id, id));
  if (!capture || capture.status !== "complete" || capture.error) throw new Error("audio_not_complete");
  const file = await new ObjectStorageService().getObjectEntityFile(capture.objectPath);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of file.createReadStream()) {
    size += chunk.length;
    if (size > 80 * 1024 * 1024) throw new Error("audio_too_large");
    chunks.push(Buffer.from(chunk));
  }
  // Egress is 16 kHz, signed 16-bit mono PCM. Use the actual stored bytes,
  // retaining fractions of a second for usage rather than the queue's integer duration.
  return { buffer: pcmToWav(Buffer.concat(chunks)), offset: undefined, duration: size / 32000 };
}
export async function discardCapture(capture: Capture) {
  if (capture.egressId && !capture.providerEndedAt) {
    try { await livekitEgress().stopEgress(capture.egressId); }
    catch (error) { if (!providerNotFound(error)) throw error; }
  }
  await deleteLivekitAudio(capture.id);
}
export async function reconcileLivekitRecordings() {
  await new ObjectStorageService().cleanupStaleCallAudioParts();
  const sessions = await db.select().from(callRecordingSessions).where(and(
    eq(callRecordingSessions.provider, "livekit"), eq(callRecordingSessions.inventoryComplete, false),
  )).limit(10);
  for (const session of sessions) {
    try {
      const allowed = await recordingAllowed(session.id);
      const rooms = await livekitRooms().listRooms([session.roomSid]);
      const infos = await livekitEgress().listEgress({ roomName: session.roomSid });
      for (const info of infos) await storeEgressEvent(info);
      if (!rooms.length) {
        await db.update(callRecordingSessions).set({
          roomEndedAt: session.roomEndedAt || new Date().toISOString(),
          ...(session.status === "recording" ? { status: "processing" as const } : {}),
        }).where(eq(callRecordingSessions.id, session.id));
      } else if (allowed && callRecordingEnabled() && Date.now() < new Date(allowed.c.endsAt).getTime()) {
        for (const participant of await livekitRooms().listParticipants(session.roomSid)) {
          for (const track of participant.tracks) await startAudioCapture(session.roomSid, participant.identity, track);
        }
      } else {
        await livekitRooms().deleteRoom(session.roomSid);
      }
      const captures = await db.select().from(livekitAudioCaptures).where(eq(livekitAudioCaptures.sessionId, session.id));
      for (const capture of captures) {
        if (!allowed && capture.status !== "deleted") await discardCapture(capture);
        else if (capture.status === "stored") await finalizeCapture(capture.id);
        else if (capture.status !== "deleted" && (capture.error || (
          ["starting", "receiving"].includes(capture.status) &&
          Date.now() - new Date(capture.updatedAt).getTime() > 90_000))) {
          await db.update(livekitAudioCaptures).set({ status: "failed", error: capture.error || "audio_interrupted" })
            .where(eq(livekitAudioCaptures.id, capture.id));
          await discardCapture(capture);
          await db.update(callRecordingSessions).set({ processingError: "recording_interrupted" })
            .where(eq(callRecordingSessions.id, session.id));
        }
      }
      const remaining = await db.select().from(livekitAudioCaptures).where(eq(livekitAudioCaptures.sessionId, session.id));
      if (!rooms.length && !infos.some((x) => x.status < EgressStatus.EGRESS_COMPLETE) &&
        remaining.every((x) => ["complete", "deleted"].includes(x.status))) {
        await db.update(callRecordingSessions).set({
          inventoryComplete: true,
          ...(!allowed ? { status: "withdrawn" as const, processingError: "consent_withdrawn" } :
            remaining.some((x) => x.error) || !["client", "lawyer"].every((speaker) => remaining.some((x) => x.speaker === speaker))
              ? { status: "failed" as const, processingError: "recording_interrupted" } : {}),
        }).where(eq(callRecordingSessions.id, session.id));
      }
    } catch { logger.warn({ sessionId: session.id }, "LiveKit audio reconciliation will retry"); }
  }
  // Retention covers completed inventories as well as unfinished sessions.
  const expired = await db.select({ capture: livekitAudioCaptures }).from(livekitAudioCaptures)
    .innerJoin(callRecordingSessions, eq(livekitAudioCaptures.sessionId, callRecordingSessions.id))
    .where(and(sql`${callRecordingSessions.createdAt} < NOW() - INTERVAL '24 hours'`,
      sql`${livekitAudioCaptures.status} <> 'deleted'`)).limit(10);
  for (const { capture } of expired) await discardCapture(capture);
}
