---
'soundlink': patch
---

API emulator: budget increase (`current_cycle`, `current_and_renewals`) and budget decrease are now rejected only on the last cycle day, matching the Public API's 24-hour rule. They were rejected with 2 and 3 days left. The error message now matches the Public API: `Campaign {id} has less than 24 hours left in this cycle`.
