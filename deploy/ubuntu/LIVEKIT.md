# LiveKit Cloud cutover on Ubuntu

This is **video consultation with audio-only recording**. LiveKit Cloud transports
camera and microphone media. With both participants' explicit consent, the API
starts one audio-only Egress job per microphone track. Egress streams to the app
over WSS; the app writes private temporary PCM audio through `objectStorage.ts`
to the existing `/srv/consultwithlawyer/uploads` volume. After the room ends,
ElevenLabs transcribes each speaker's audio. The existing lawyer-only transcript
review and document-draft/publish workflow stays in place.

No MinIO, S3 bucket, public file hostname, inbound UDP, or media server is needed
on your laptop. The laptop must stay awake and online throughout recording.
An interrupted stream is marked incomplete, not silently accepted as a full
transcript. Ordinary calls can run without recording.

## 1. Before changing the running server

- Review the code and this guide; schedule a maintenance window with no calls.
- Back up PostgreSQL and the uploads directory **off this laptop**. Keep the
  backup encrypted; do not post a database dump or private recordings in Git.
- Keep Twilio account credentials until all historical recording deletion jobs
  have finished. Twilio Verify phone OTP still uses Account SID + Auth Token.
- Do not remove or rename the historical Twilio tables. The new schema is
  additive: existing sessions and rooms default to the `twilio` provider.
- Keep both LiveKit flags `false` initially. New Terms, Privacy, and Disclaimer
  revisions are **pending legal review**; an old approval does not approve them.

## 2. Create a LiveKit Cloud project

1. Create/open your project at `https://cloud.livekit.io/`.
2. Copy its `wss://…livekit.cloud` project URL, API key, and API secret into the
   root-only server environment below. Never put secrets in `VITE_` variables.
3. Enable Egress/recording for the project and check the current plan's billing,
   concurrent Egress limits, and regional availability. A two-person recorded
   consultation needs two simultaneous audio Egress jobs; reconnecting and
   republishing a microphone can create another track job.
4. Under the project's webhooks settings, add:

   `https://consultwithlawyer.in/api/communications/livekit-events`

   Select the **same API key** configured on the server for signing. Subscribe
   to room/track and Egress events. There is no separate `LIVEKIT_WEBHOOK_KEY`;
   the SDK verifies the raw webhook body with your API key and API secret.
5. Do **not** enable project-wide automatic recording or auto-egress. Only this
   app's consent-gated server code should start Egress.

Use dedicated project credentials and restrict access to the Cloud dashboard:
anyone with project administrator credentials can change media settings outside
the app. Encryption in transit is not end-to-end encryption against the media
provider when provider-side transcription/export is enabled.

## 3. Configure the Ubuntu environment

On Ubuntu, not in the Replit shell:

```bash
cd /opt/legal-connect
sudo chmod 600 /etc/consultwithlawyer/app.env
sudo nano /etc/consultwithlawyer/app.env
```

Add the following, replacing placeholders **only inside that private file**:

```dotenv
APP_PUBLIC_URL=https://consultwithlawyer.in
OBJECT_STORAGE_PROVIDER=local
LOCAL_OBJECT_STORAGE_DIR=/var/lib/legal-connect/objects
LIVEKIT_URL=wss://YOUR_PROJECT.livekit.cloud
LIVEKIT_API_KEY=YOUR_PROJECT_KEY
LIVEKIT_API_SECRET=YOUR_PROJECT_SECRET
LIVEKIT_AUDIO_STREAM_SECRET=YOUR_SEPARATE_RANDOM_SECRET
LIVEKIT_CALLS_ENABLED=false
LIVEKIT_RECORDING_ENABLED=false
ELEVENLABS_API_KEY=YOUR_ELEVENLABS_SERVER_API_KEY
```

Generate the separate relay secret locally:

```bash
openssl rand -hex 32
```

Paste its output into `LIVEKIT_AUDIO_STREAM_SECRET`. Do not reuse a LiveKit,
Clerk, or database password. Do not share populated environment files/logs.
Use an ElevenLabs key permitted to use Speech-to-Text. Ubuntu cannot use
Replit's managed connector credentials. This code uses `/v1/speech-to-text`,
`scribe_v3` for calls, word timestamps, and speaker labels from the authenticated
consultation identities (not voice-based identity recognition).

The Speech-to-Text response provides transcript and timestamp data, not a billed
usage total. ElevenLabs documents billing by the duration of audio submitted,
including silence. The app stores only the number of seconds and number of
successful tracks in daily usage totals, never the audio or transcript there.
For optional estimates, set `ELEVENLABS_USD_PER_AUDIO_HOUR` in `app.env` to
the rate shown for your account and model. Leave it empty when you do not know
the applicable rate; estimated costs remain unavailable rather than zero.
ElevenLabs' [API pricing page](https://elevenlabs.io/pricing/api) currently
lists Scribe v3 at $0.20 per audio hour, but plan/account rates can differ.
Two participant tracks sent separately count separately, even when they overlap
in the meeting. Estimates cover successful track submissions with known
duration; dictation and uncertain failures without measured usage remain
unpriced. Existing usage is not retroactively assigned a cost when a rate is set.
The audio-usage counters are additive schema changes: back up PostgreSQL and
apply the current schema using the steps in [the deployment guide](README.md#5-build-the-docker-image-and-apply-the-schema)
before restarting the updated app.

Remove obsolete `TWILIO_CALLS_ENABLED` and `TWILIO_CALL_RECORDING_ENABLED`.
Do not remove `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, or Verify settings if you
still use phone OTP or have legacy recordings pending deletion.

## 4. Back up, rebuild, apply schema, restart

Use your existing checkout and frontend build environment; do not change Clerk
domains or enable its proxy as part of this migration.

```bash
cd /opt/legal-connect
git pull --ff-only origin main
sudo install -d -m 700 /var/backups/consultwithlawyer
BACKUP="/var/backups/consultwithlawyer/before-livekit-$(date +%F-%H%M%S).dump"
sudo -u postgres pg_dump -Fc consultwithlawyer | sudo tee "$BACKUP" >/dev/null
sudo chmod 600 "$BACKUP"
# Confirm the dump is readable before continuing:
sudo cat "$BACKUP" | pg_restore --list >/dev/null
sudo install -d -o 10001 -g 10001 -m 700 /srv/consultwithlawyer/uploads/call-audio
df -h /srv/consultwithlawyer/uploads

sudo docker compose --env-file /etc/consultwithlawyer/frontend-build.env \
  -f deploy/ubuntu/docker-compose.yml build app
sudo docker compose --env-file /etc/consultwithlawyer/frontend-build.env \
  -f deploy/ubuntu/docker-compose.yml stop app
sudo docker compose --env-file /etc/consultwithlawyer/frontend-build.env \
  -f deploy/ubuntu/docker-compose.yml run --rm app \
  pnpm --filter @workspace/db run push
```

Read the schema proposal. Expected changes: provider columns on consultations and
recording sessions, and a `livekit_audio_captures` table with indexes. **Stop if it
proposes dropping existing records/tables. Do not use `push-force`.**

```bash
sudo docker compose --env-file /etc/consultwithlawyer/frontend-build.env \
  -f deploy/ubuntu/docker-compose.yml up -d app
curl -fsS https://consultwithlawyer.in/api/healthz
curl -fsS https://consultwithlawyer.in/api/readyz
sudo docker compose --env-file /etc/consultwithlawyer/frontend-build.env \
  -f deploy/ubuntu/docker-compose.yml logs --tail=80 app
```

The API remains on loopback port 8080. Do not open 8080 or PostgreSQL publicly.
Caddy's existing `reverse_proxy 127.0.0.1:8080` supports WebSocket upgrades.
If using Cloudflare Tunnel instead, keep both `/api/communications/livekit-events`
and `/api/communications/livekit-audio` routed to the app. They must not redirect
to a login/challenge page. The webhook rejects unsigned POSTs; the WSS receiver
requires a short-lived, single-use signed destination generated by the backend.
Do not log WSS query strings in reverse-proxy/access logs.

## 5. Enable video first, then test optional recording

After provider setup and current-policy legal review, set
`LIVEKIT_CALLS_ENABLED=true`, leave `LIVEKIT_RECORDING_ENABLED=false`, then:

```bash
sudo docker compose --env-file /etc/consultwithlawyer/frontend-build.env \
  -f /opt/legal-connect/deploy/ubuntu/docker-compose.yml up -d --force-recreate app
```

Use a legitimate test consultation between two authorized test accounts.
Do not bypass paid-checkout or legal approval controls or charge a real client
for this test. Verify video, microphone, camera toggle, mute, speaker unlock on
Safari, reconnect, and end-of-window closure from two devices.

After you approve provider retention/billing terms and the consent disclosures,
set `LIVEKIT_RECORDING_ENABLED=true` and recreate the container again.
Use a brief non-sensitive synthetic conversation and verify:

- Without both opt-ins, no audio Egress starts and no recording is created.
- Both opt in: video stays live, only microphone audio Egress jobs are created,
  and private files appear under `uploads/call-audio`.
- End the room: Egress completes, the assigned lawyer sees a transcript and can
  correct it; an unrelated lawyer/client cannot access it.
- Audio files are removed after successful transcription. If a provider call
  fails, retry/deletion status remains durable; no successful partial transcript.
- Withdraw consent mid-call: call closes; future joins are unrecorded; unfinished
  audio is discarded. The existing transcript/drafting publish boundary remains.
- Disconnect/restart the receiver during a test: incomplete audio is failed and
  cleaned up, not represented as a complete consultation transcript.

Do not enable for clients until this **real two-device provider test** passes.
Local mocked tests cannot prove your Cloud Egress entitlement, public WSS route,
network stability, microphone format, or ElevenLabs account permissions.

## Operations and rollback

- The receiver downsamples the explicitly configured stereo 48kHz PCM stream to
  mono 16kHz PCM while writing. A 30-minute microphone track is about **58 MB**;
  two tracks are about **116 MB** until deletion. LiveKit/ElevenLabs charges are
  separate; the admin's legacy Twilio usage panel does not measure them.
- The receiver limits concurrent streams and file size, refuses new local
  recordings with less than 1 GiB free, and checks consent/expiry every five
  seconds. Room closure/expiry and provider reconciliation run on worker ticks.
- Temporary audio has a 24-hour cleanup target while the app is running.
  A powered-off laptop cannot execute cleanup. Stale partial local writes are
  removed by the audio cleanup worker. Exclude `uploads/call-audio` from routine
  long-lived backups unless your reviewed retention policy explicitly covers
  those copies; encrypt the volume and any retained backups.
- Monitor available disk, container restarts, reconciliation warnings, LiveKit
  Egress failures/limits and ElevenLabs errors. Eight GB of laptop RAM does not
  guarantee call reliability; use reliable power, internet and disabled suspend.
- Rollback without deleting data: set both LiveKit flags `false`, recreate the
  container, and restore the prior reviewed application image if necessary.
  Never drop the new tables or wipe the uploads volume to undo a code rollout.
  Keep the additive schema so historical/new recording cleanup can continue.

## Sources reviewed

- https://docs.livekit.io/reference/server-sdk-js/
- https://docs.livekit.io/reference/other/egress/api/
- https://docs.livekit.io/transport/media/ingress-egress/egress/track/
- https://docs.livekit.io/transport/media/ingress-egress/egress/outputs/
- https://docs.livekit.io/realtime/server/webhooks/
- https://docs.livekit.io/realtime/server/generating-tokens/
- https://github.com/livekit/egress/blob/main/pkg/pipeline/builder/audio.go
- https://elevenlabs.io/docs/api-reference/speech-to-text/convert

Some uploaded-plan assumptions were not adopted: local disk is not an
S3-compatible bucket; webhook signing uses the project key/secret; unified
Egress chooses audio tracks explicitly; no unverified claim about a provider's
shutdown, free allowance, data residency, or leak-proof security is relied upon.
