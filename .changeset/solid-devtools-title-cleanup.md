---
'@tanstack/solid-devtools': patch
---

Dispose a custom `name` title when the plugin strip removes its heading, for example when the plugin opens, instead of keeping it until the adapter unmounts. A `destroyTitle` hook passed with the plugin is still called.
