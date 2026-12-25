---
'@tanstack/devtools-a11y': patch
---

Clear the page overlays before an audit runs again. The outline classes and rule tooltips of the previous audit were still on the page while axe ran, so running the audit again found fewer issues. They are drawn again when the audit finishes.
