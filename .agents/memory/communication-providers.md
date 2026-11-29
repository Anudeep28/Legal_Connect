---
name: Communication providers
description: Owner's LiveKit Cloud selection, audio-only consent scope, Ubuntu-local storage, and legacy Twilio boundary.
---

Use Resend for email, Twilio for optional SMS phone verification, and LiveKit Cloud for video consultations. The owner explicitly decided to migrate calling from Twilio to LiveKit Cloud, using the uploaded migration brief as guidance and asking for current documentation research.

**Why:** The owner's later LiveKit decision supersedes the earlier Twilio fallback for calls, but does not ask to replace phone OTP or email.

**How to apply:** Keep Twilio verification and legacy media cleanup separate from the calling cutover. Provider selection is not evidence that credentials are connected or that live delivery works.

The original repository is https://github.com/Anudeep28/law_consultation. Inspection found randomly generated public `meet.jit.si` meeting links, not a participant-authenticated calling integration. Its Socket.IO code handles chat; ElevenLabs handles transcription, not calls.

**Why:** A hard-to-guess meeting link does not enforce this app's client/assigned-lawyer access rules. This is not a claim that Jitsi itself cannot support authenticated deployments.

**How to apply:** Do not carry over public meeting links as secure consultation calling or mistake transcription for a call provider.

The owner dismissed both the Twilio and Resend connection cards and said to
continue without each integration. Prepare the implementation without requesting
replacement credentials or pretending the services are active.

**Why:** The owner explicitly chose to proceed without connecting provider accounts.

**How to apply:** Leave activation gated, distinguish synthetic tests from live
verification, and offer connection again only when the owner is ready to activate.

For call-to-document work the owner chose “Opt-in post-call transcript” and “Build now, keep disabled,” and requested policies describing call recording with consent.

**Why:** Building the capability and revising disclosures are not permission to start recording real consultations.

**How to apply:** Preserve default-off recording until separately authorized. Keep transcript review and explicit lawyer-controlled document delivery; validate a controlled provider call before claiming live readiness.

## Video calls with audio-only recording
Owner wants live camera video in consultations, but only audio exported for ElevenLabs transcription, and only when both client and lawyer opt in.
**Why:** transcripts need audio only; storing video adds privacy risk and cost.
**How to apply:** Scope LiveKit Egress to authenticated microphone tracks only, never camera tracks or automatic room recording. A provider change needs fresh consent; do not treat old Twilio consent as LiveKit consent. Policy wording changes need a new pending-review revision, not in-place edits.

## Ubuntu recording storage
The owner chose Docker with local disk to avoid MinIO, then asked to reuse the existing storage adapter rather than provisioning a new bucket.
**Why:** The existing Ubuntu deployment already has a private persistent volume, and the server is a small laptop; extra object-storage infrastructure was not requested.
**How to apply:** Local filesystem storage is not an S3/GCS endpoint for Cloud Egress. Use an authenticated audio-only WSS receiver with the existing private storage abstraction; do not silently provision a bucket or introduce MinIO. A real two-device Cloud Egress test is still needed before claiming production recording readiness.
