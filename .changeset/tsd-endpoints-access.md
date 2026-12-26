---
'@tanstack/devtools-event-bus': minor
'@tanstack/devtools-bundler-core': patch
'@tanstack/devtools-vite': patch
'@tanstack/devtools-rspack': patch
---

Refuse requests from other websites to the dev server endpoints that open source files and pipe console logs, with the same `allowedHosts` and `allowedOrigins` as the event bus. "Go to Source" links in the browser console ask before they open the file if the app is not open on `localhost`. Export `checkAccess` from `@tanstack/devtools-event-bus/server`.
