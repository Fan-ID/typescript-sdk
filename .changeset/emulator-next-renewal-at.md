---
'soundlink': patch
---

API emulator: `GET /v1/campaigns/:id` now returns `nextRenewalAt` for active auto-renew campaigns, consistent with `cycleDay` from `set_metrics`. It was always `null`.
