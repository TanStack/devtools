---
'@tanstack/devtools-rspack': patch
---

Send the current `package.json` when the marketplace opens, without waiting for the outdated dependencies. In a project where Rspack does not watch the `package.json` in the working directory, a package installed from the marketplace was shown as available again after a page reload, until the dev server restarted.
