---
'@tanstack/devtools-vite': patch
'@tanstack/devtools-rspack': patch
---

Remove the package management listeners when the dev server closes, so that after a restart a request from the marketplace, such as installing a package, runs only once.
