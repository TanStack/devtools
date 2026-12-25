---
'@tanstack/devtools-bundler-core': patch
'@tanstack/devtools-rspack': patch
'@tanstack/devtools-vite': patch
---

Show server logs in the browser console when the dev server uses HTTPS, by sending them to a local HTTP server instead of one whose certificate the server runtime may not trust.
