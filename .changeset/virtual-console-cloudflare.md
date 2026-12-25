---
'@tanstack/devtools-bundler-core': patch
---

Show server logs in the browser console when the server runs on Cloudflare Workers. The logs were only sent once 20 of them had piled up, because the runtime cancels the timer that sends them when the response ends.
