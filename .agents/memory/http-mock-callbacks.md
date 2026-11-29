---
name: HTTP mock callback compatibility
description: Nock 15 dynamic replies use a Fetch Request, unlike older callback examples.
---

For Nock 15 dynamic replies, use a single Fetch Request parameter and read the body asynchronously. A two-parameter reply callback is interpreted as callback-style asynchronous work.

**Why:** Older URI/body examples caused both misleading immediate failures and ten-second SDK timeouts during LiveKit testing, even though the mock had been consumed. The installed implementation and typings differed from older README examples.

**How to apply:** Inspect the installed reply signature before copying an older mock example. Avoid assuming that a consumed mock means its response callback finished.
