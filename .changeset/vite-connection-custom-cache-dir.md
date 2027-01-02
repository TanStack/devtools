---
'@tanstack/devtools-vite': patch
---

Inject the event bus port, host and protocol into dependencies pre-bundled into a custom `cacheDir`, so the browser connects to the right port when the default one is taken or another one is configured.
