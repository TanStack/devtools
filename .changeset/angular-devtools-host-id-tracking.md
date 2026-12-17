---
'@tanstack/angular-devtools': patch
---

Keep updating and destroying a plugin's pane and title components when the plugin changes the id of its host element, for example with `host: { id }`, instead of skipping the destroy of the pane and re-creating the title on every render.
