---
'@tanstack/devtools-event-bus': minor
'@tanstack/devtools-vite': patch
---

Report why the event bus could not start instead of failing silently. `ServerEventBus.start()` now rejects when the server cannot listen, for example on an unknown host or a port that needs more permissions, and a later `start()` tries again. It also rejects when `stop()` is called before the server listens. The Vite dev server, which used to hang in that case, logs the error and starts without the event bus. The Rspack plugin logs the error too.

If you call `ServerEventBus.start()` yourself, handle the rejection, for example with `.catch()`. Node.js ends the process on an unhandled one, while the promise used to stay pending.
