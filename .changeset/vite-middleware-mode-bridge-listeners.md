---
'@tanstack/devtools-vite': patch
---

Remove the event listeners that forward devtools events to isolated server runtimes when the dev server closes in middleware mode, so they no longer pile up on every restart.
