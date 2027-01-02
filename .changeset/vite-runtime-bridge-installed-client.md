---
'@tanstack/devtools-vite': patch
---

Show server events in the devtools when the server code runs in a separate worker, such as with Nitro v3 or Cloudflare. Before, they were lost if `@tanstack/devtools-event-client` was an installed package, also as a dependency of another one such as TanStack AI.
