import type { Request, Response } from "express";
import { WebhookReceiver } from "livekit-server-sdk";
import { and, eq } from "drizzle-orm";
import { db, callRecordingSessions } from "@workspace/db";
import { startAudioCapture, stopPublishedAudio, storeEgressEvent } from "./livekit-recording-lifecycle";
import { logger } from "./logger";

export async function livekitWebhook(req: Request, res: Response): Promise<void> {
  const key = process.env.LIVEKIT_API_KEY;
  const secret = process.env.LIVEKIT_API_SECRET;
  if (!key || !secret || !Buffer.isBuffer(req.body)) { res.status(403).end(); return; }
  let event;
  try {
    event = await new WebhookReceiver(key, secret).receive(req.body.toString("utf8"), req.get("Authorization"));
  } catch { res.status(403).end(); return; }
  try {
    if (event.event === "track_published" && event.room && event.participant && event.track) {
      await startAudioCapture(event.room.name, event.participant.identity, event.track);
    } else if (event.event === "track_unpublished" && event.room && event.track) {
      await stopPublishedAudio(event.room.name, event.track.sid);
    } else if (event.event === "room_finished" && event.room) {
      await db.update(callRecordingSessions).set({ roomEndedAt: new Date().toISOString() })
        .where(and(eq(callRecordingSessions.provider, "livekit"), eq(callRecordingSessions.roomSid, event.room.name)));
    } else if (event.egressInfo) {
      await storeEgressEvent(event.egressInfo);
    }
    // Duplicate/out-of-order events are idempotent; reconciliation handles misses.
    res.status(204).end();
  } catch {
    logger.error("LiveKit webhook processing failed; saved intents will be reconciled");
    res.status(500).end();
  }
}
