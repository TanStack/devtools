---
'@tanstack/devtools-event-client': patch
---

Reuse a single fallback `EventTarget` per `EventClient` when neither `globalThis.__TANSTACK_EVENT_TARGET__` nor `window` is available, so listeners, emits and cleanups all hit the same target in non-browser runtimes.
