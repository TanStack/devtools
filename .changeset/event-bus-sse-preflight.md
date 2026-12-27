---
'@tanstack/devtools-event-bus': patch
---

Send events without a preflight request when the client falls back to server-sent events. With `server.https`, Vite answered that request with its own CORS settings, so events from pages in `allowedOrigins` were lost.
