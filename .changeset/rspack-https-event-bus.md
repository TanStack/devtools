---
'@tanstack/devtools-rspack': patch
---

Connect the devtools to the dev server in Safari when the Rspack dev server uses HTTPS. The event bus now runs on the dev server and its port instead of on a separate HTTP server, which Safari blocks on HTTPS pages. As before, it only accepts connections from the same machine.
