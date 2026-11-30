---
name: AI usage history
description: Historical plan attribution, usage privacy, and duration-based speech-to-text estimates.
---

Historical plan attribution cannot be reconstructed from a lawyer's current subscription or credit balance. Record the plan applied with each daily request counter, show every plan used if it changes within a day, and mark older unsnapshotted counts as incomplete rather than guessing.

**Why:** The account record keeps current plan state, not a subscription history; showing today's plan as an old plan would be misleading.

**How to apply:** Any extension to AI usage reporting should remain account-scoped and contain only operational counts and plan metadata, never prompts, transcripts, or case facts.

ElevenLabs batch speech-to-text cost estimates must use the full submitted audio duration, including silence and each separately submitted participant track. Never substitute word timestamps or the meeting's elapsed time for billable audio.

**Why:** ElevenLabs documents per-audio-hour billing including silence; overlapping participant tracks are separate submissions. Its synchronous transcript response does not establish an invoice charge. Published rates can vary by account/model, so an estimate must use an explicitly configured applicable rate and keep unknown usage unpriced.

**How to apply:** Preserve the distinction between measured usage estimates and provider invoices; retain null for unavailable costs, including old records, dictation without measured duration, and uncertain provider failures. Reference: https://elevenlabs.io/docs/overview/capabilities/speech-to-text
