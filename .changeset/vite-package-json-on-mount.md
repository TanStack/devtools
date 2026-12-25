---
'@tanstack/devtools-vite': patch
---

Send the current `package.json` and outdated dependencies when the marketplace opens, instead of those from when the dev server started. A package installed from the marketplace was shown as available again after a page reload, until the dev server restarted.
