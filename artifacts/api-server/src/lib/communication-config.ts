// Configuration flags describe availability, never successful delivery.
export const LIVEKIT_RECORDING_CONSENT_VERSION = "call-recording-consent-livekit-v1";
export function callsEnabled() {
  return process.env.LIVEKIT_CALLS_ENABLED === "true" && Boolean(
    livekitUrl() && process.env.LIVEKIT_API_KEY?.trim() && process.env.LIVEKIT_API_SECRET?.trim(),
  );
}
// Usage Records require Account SID + Auth Token; API key credentials are not needed.
export function twilioUsageLookupConfigured() {
  return Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN);
}
// Opt-in recording is separately gated and is off unless an operator explicitly
// enables it after policy, billing and provider-retention review.
export function callRecordingEnabled() {
  return process.env.LIVEKIT_RECORDING_ENABLED === "true" && callsEnabled() &&
    Boolean(publicAppUrl() && process.env.LIVEKIT_AUDIO_STREAM_SECRET &&
      process.env.LIVEKIT_AUDIO_STREAM_SECRET.length >= 32);
}
export function callRecordingCallbackUrl() {
  const base = publicAppUrl();
  return base ? `${base}/api/communications/livekit-events` : null;
}
export function livekitUrl() {
  try {
    const url = new URL(process.env.LIVEKIT_URL || "");
    return url.protocol === "wss:" && !url.username && !url.password &&
      url.pathname === "/" && !url.search && !url.hash ? url.origin : null;
  } catch { return null; }
}
export function phoneVerificationEnabled() {
  return process.env.TWILIO_VERIFY_ENABLED === "true" && Boolean(
    process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_VERIFY_SERVICE_SID,
  );
}
export function publicAppUrl() {
  try {
    const u = new URL(process.env.APP_PUBLIC_URL || "");
    return u.protocol === "https:" && !u.username && !u.password && u.pathname === "/" && !u.search && !u.hash ? u.origin : null;
  } catch { return null; }
}
export function emailEnabled() {
  return process.env.EMAIL_DELIVERY_ENABLED === "true" &&
    Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM && publicAppUrl());
}
export function pushEnabled() {
  return process.env.PUSH_DELIVERY_ENABLED === "true" && Boolean(
    process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT,
  );
}
export function communicationServices() {
  return {
    callsEnabled: callsEnabled(),
    phoneVerificationEnabled: phoneVerificationEnabled(),
    emailEnabled: emailEnabled(),
    pushEnabled: pushEnabled(),
    pushPublicKey: pushEnabled() ? process.env.VAPID_PUBLIC_KEY : null,
    recordingEnabled: callRecordingEnabled(),
    remindersEnabled: true,
  };
}
