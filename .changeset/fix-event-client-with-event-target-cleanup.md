---
'@tanstack/devtools-event-client': patch
---

Remove internal `EventTarget` listener in the cleanup function returned by `EventClient.on(..., { withEventTarget: true })`
