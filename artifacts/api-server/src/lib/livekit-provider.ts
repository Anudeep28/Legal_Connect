import {
  AccessToken, RoomServiceClient, EgressClient, StartEgressRequest,
  MediaSource, Output, StreamOutput, StreamProtocol, TrackSource,
} from "livekit-server-sdk";
import { livekitUrl } from "./communication-config";

export function livekitRooms() {
  const url = livekitUrl();
  if (!url) throw new Error("livekit_not_configured");
  return new RoomServiceClient(url.replace("wss:", "https:"),
    process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET, { requestTimeout: 10 });
}
export function livekitEgress() {
  const url = livekitUrl();
  if (!url) throw new Error("livekit_not_configured");
  return new EgressClient(url.replace("wss:", "https:"),
    process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET, { requestTimeout: 10 });
}
export async function livekitJoinToken(identity: string, room: string, ttl: number) {
  const token = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET, { identity, ttl });
  token.addGrant({
    roomJoin: true, room, canPublish: true, canSubscribe: true, canPublishData: false,
    canPublishSources: [TrackSource.CAMERA, TrackSource.MICROPHONE],
    roomAdmin: false, roomCreate: false, roomRecord: false,
  });
  return token.toJwt();
}
// Unified Egress API: explicitly select ONE audio track, no video/data/template
// source, and ONE WSS output. BOTH fixes output at stereo PCM (S16LE/48kHz).
// https://docs.livekit.io/reference/other/egress/api/
export function audioTrackEgressRequest(roomName: string, trackId: string, url: string) {
  if (!url.startsWith("wss://")) throw new Error("insecure_audio_destination");
  return new StartEgressRequest({
    roomName,
    source: { case: "media", value: new MediaSource({
      audio: { captureAll: false, routes: [
        { match: { case: "trackId", value: trackId }, channel: 0 },
      ] },
    }) },
    outputs: [new Output({ config: {
      case: "stream", value: new StreamOutput({ protocol: StreamProtocol.WEBSOCKET, urls: [url] }),
    } })],
  });
}
export function providerNotFound(error: unknown) {
  const e = error as { status?: number; code?: string };
  return e?.status === 404 || e?.code === "not_found";
}
