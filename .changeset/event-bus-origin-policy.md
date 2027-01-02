---
'@tanstack/devtools-event-bus': minor
'@tanstack/devtools-bundler-core': patch
'@tanstack/devtools-vite': patch
'@tanstack/devtools-rspack': patch
---

Refuse event bus requests from other websites over WebSocket, server-sent events and POST. Localhost, IP addresses of the machine, the configured `host`, hosts listed in the `allowedHosts` of the dev server, the host of `client.webSocketURL` in Rspack, and origins listed in Vite's `server.cors.origin` are allowed, as are clients without an `Origin` header. Add other pages with the new `allowedHosts` and `allowedOrigins` options of `eventBusConfig`. Allowed pages can now also send events when they fall back to server-sent events.
