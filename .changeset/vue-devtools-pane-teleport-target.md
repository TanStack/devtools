---
'@tanstack/vue-devtools': patch
---

Teleport plugin panes to the element the core mounts them into instead of a `#id` selector. Vue resolved the selector in the main `document`, so a pane opened in the detached window, or opened again after its element was replaced, rendered empty.
