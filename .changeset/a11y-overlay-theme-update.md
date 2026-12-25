---
'@tanstack/devtools-a11y': patch
---

Recolor the page overlays in place when the devtools theme changes, instead of drawing them again. A redraw queried every issue selector again, so it could highlight an element that replaced an audited one, and it replaced the highlight of a selected issue with all highlights.
