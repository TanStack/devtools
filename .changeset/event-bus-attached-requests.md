---
'@tanstack/devtools-vite': patch
'@tanstack/devtools-event-bus': patch
---

Keep the Vite dev server running when the browser posts an event with `server.https` enabled, and stop Vite from writing its own response into the server-sent events of the event bus.
