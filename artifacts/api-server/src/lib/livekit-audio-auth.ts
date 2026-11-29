import { createHmac, timingSafeEqual } from "node:crypto";
import { publicAppUrl } from "./communication-config";

export const AUDIO_STREAM_PATH = "/api/communications/livekit-audio";
export function audioStreamSignature(id: string, expires: string, secret = process.env.LIVEKIT_AUDIO_STREAM_SECRET || "") {
  if (secret.length < 32) throw new Error("audio_stream_secret_not_configured");
  return createHmac("sha256", secret).update(`livekit-audio-v1\n${id}\n${expires}`).digest("hex");
}
export function verifyAudioStreamUrl(url: URL, now = Date.now(), secret?: string) {
  const id = url.searchParams.get("capture") || "";
  const expires = url.searchParams.get("expires") || "";
  const signature = url.searchParams.get("signature") || "";
  if (url.pathname !== AUDIO_STREAM_PATH || !/^[a-f0-9-]{36}$/.test(id) || !/^\d{10,13}$/.test(expires) ||
    Number(expires) <= now || Number(expires) > now + 2 * 60 * 60_000 || !/^[a-f0-9]{64}$/.test(signature)) return null;
  try {
    const expected = audioStreamSignature(id, expires, secret);
    return timingSafeEqual(Buffer.from(expected), Buffer.from(signature)) ? id : null;
  } catch { return null; }
}
export function audioStreamUrl(id: string, expires: number) {
  const base = publicAppUrl();
  if (!base) throw new Error("public_app_url_required");
  const url = new URL(AUDIO_STREAM_PATH, base.replace("https:", "wss:"));
  url.searchParams.set("capture", id);
  url.searchParams.set("expires", String(expires));
  url.searchParams.set("signature", audioStreamSignature(id, String(expires)));
  return url.toString();
}
