---
'@tanstack/devtools-a11y': patch
---

Remove the page overlays (highlights and rule tooltips) when the accessibility panel is unmounted or devtools closes, draw them again from the last audit when devtools reopens, and do not draw an audit result that arrives while devtools is closed.
