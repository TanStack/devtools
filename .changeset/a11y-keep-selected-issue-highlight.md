---
'@tanstack/devtools-a11y': patch
---

Keep a selected issue the only highlight when the page overlays are drawn again, such as when devtools reopens, the plugin tab is shown again or overlays are shown again. Before, every issue was drawn while the issue stayed selected in the panel. Running the audit again or hiding overlays now clears the selection.
