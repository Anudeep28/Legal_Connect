import { pgTable, text, integer, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";
import { callRecordingSessions } from "./consultations";
import { accounts } from "./accounts";

// One durable intent per published microphone track. No media bytes or stream
// credentials in PostgreSQL. Egress IDs are separate from the existing track IDs.
export const livekitAudioCaptures = pgTable("livekit_audio_captures", {
  id: text("id").primaryKey(),
  sessionId: text("session_id").notNull().references(() => callRecordingSessions.id, { onDelete: "cascade" }),
  participantId: text("participant_id").notNull().references(() => accounts.id),
  speaker: text("speaker").$type<"client" | "lawyer">().notNull(),
  trackSid: text("track_sid").notNull(),
  egressId: text("egress_id"),
  objectPath: text("object_path").notNull(),
  status: text("status").$type<"starting" | "receiving" | "stored" | "complete" | "failed" | "deleted">().notNull().default("starting"),
  error: text("error").notNull().default(""),
  bytes: integer("bytes").notNull().default(0),
  startedAt: timestamp("started_at", { withTimezone: true, mode: "string" }),
  endedAt: timestamp("ended_at", { withTimezone: true, mode: "string" }),
  providerEndedAt: timestamp("provider_ended_at", { withTimezone: true, mode: "string" }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }).notNull().defaultNow().$onUpdate(() => new Date().toISOString()),
}, (t) => [
  uniqueIndex("livekit_capture_session_track").on(t.sessionId, t.trackSid),
  uniqueIndex("livekit_capture_egress").on(t.egressId),
  index("livekit_capture_status").on(t.status, t.updatedAt),
]);
