---
'@tanstack/devtools-vite': patch
---

Connect the browser to the event bus when `server.https` is enabled by injecting the port Vite listens on instead of 4206, and use `http` in middleware mode, where the bus runs on its own HTTP server.
