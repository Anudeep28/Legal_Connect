---
name: Policy acknowledgement registry
description: Approval-aware Terms acceptance requires synchronized server and web revision metadata.
---

Keep the server-side acknowledgement registry aligned with the current web policy revision: revision ID, effective date, content fingerprint, material-change flag, and counsel-review state. The server must require both an explicit material-change flag and a matching approved fingerprint, as well as the platform counsel-approval record. Pending or draft revisions never prompt.

**Why:** The API server's TypeScript project is isolated from the web artifact's source tree. Sharing the web module directly fails the server typecheck, so a small server manifest is maintained separately and guarded by disclosure tests that compare it to the displayed revision.

**How to apply:** When appending a material Terms revision, update the server manifest and the alignment test in the same change. Preserve prior revisions; never reuse an earlier approval or fingerprint for changed wording.
