---
'@tanstack/devtools': patch
---

Dock the floating trigger when a drag is released past the right or bottom edge. The hover and press scale changed the measured size during the drag, so the release could throw the trigger back on screen although the edge tab was shown.
