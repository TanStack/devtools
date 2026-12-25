---
'@tanstack/devtools-vite': patch
---

Read the event bus port, host and protocol from a virtual module instead of writing them into pre-bundled dependencies, so the browser no longer connects to an old port from its cache after a dev server restart.
