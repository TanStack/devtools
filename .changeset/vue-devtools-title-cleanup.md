---
'@tanstack/vue-devtools': patch
---

Unmount a custom `name` title when the plugin strip removes its heading, for example when the plugin opens. A title is now tied to its heading element, so it renders again in the new heading after the plugin closes instead of staying in the removed one.
