---
'@tanstack/devtools-event-client': patch
---

Remove the internal event target listener registered by `on(..., { withEventTarget: true })` when its cleanup runs, and skip registering it when the client is disabled, so callbacks stop firing after cleanup.
