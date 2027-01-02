---
'@tanstack/devtools-a11y': patch
---

Recolor the page overlay of a selected issue in place when the devtools theme changes, instead of drawing it again. The redraw queried the issue selectors again, so it could highlight an element that replaced an audited one.
