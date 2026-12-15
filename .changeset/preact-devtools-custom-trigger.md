---
'@tanstack/preact-devtools': patch
---

Render the current `config.customTrigger`. The adapter read it once when the devtools were created, so a trigger passed in a later render was never shown. The trigger is now derived from `config.customTrigger` on every render.
