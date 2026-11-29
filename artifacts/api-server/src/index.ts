import app from "./app";
import { logger } from "./lib/logger";
import { startCommunicationWorker } from "./lib/communication-worker";
import { startCallRecordingWorker } from "./lib/call-recordings";
import { bootstrapConfiguredOwner } from "./lib/owner-admin";
import { startAiUsageRetentionWorker } from "./lib/ai-usage";
import { startDatabaseOutageMonitor } from "./lib/database-outage-monitor";
import { attachLivekitAudioReceiver } from "./lib/livekit-audio-receiver";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);
const host = process.env.HOST || "0.0.0.0";

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

await bootstrapConfiguredOwner();

const server = app.listen(port, host, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
  startCommunicationWorker();
  startCallRecordingWorker();
  // Historical Twilio usage remains readable, but no active Twilio billing poll.
  startAiUsageRetentionWorker();
  startDatabaseOutageMonitor();
});
attachLivekitAudioReceiver(server);
