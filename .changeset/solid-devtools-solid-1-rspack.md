---
'@tanstack/solid-devtools': patch
---

Keep Solid 1 apps building with Rspack. The error boundary around each plugin read `Errored`, which only Solid 2 exports, in a way that Rspack reports as a missing export.
