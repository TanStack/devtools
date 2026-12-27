---
'@tanstack/devtools-event-bus': patch
---

Connect the devtools to the dev server over WebSocket when `server.https` is used together with `@cloudflare/vite-plugin`, which closed the connection of the event bus.
