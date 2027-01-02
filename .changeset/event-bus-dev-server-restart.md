---
'@tanstack/devtools-event-bus': patch
---

Keep events flowing between the browser and the dev server after the dev server restarts. The event bus now attaches to the new server when `httpServer` is set, as with Vite's `server.https`, and returns the port in use when it reuses the server it already started.
