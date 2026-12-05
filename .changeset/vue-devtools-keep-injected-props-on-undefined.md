---
'@tanstack/vue-devtools': patch
---

Keep the devtools core's injected plugin props (`theme`, `devtoolsOpen`) when a plugin's `props` sets them to `undefined`. Vue treats an `undefined` prop as absent, so passing `{ devtoolsOpen: undefined }` now behaves like omitting it instead of erasing the injected value; explicit non-`undefined` user props still take precedence.
