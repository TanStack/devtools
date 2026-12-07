---
'@tanstack/devtools': patch
---

Close the pane of a plugin that is removed from `plugins` while it is open. Its pane and tab used to stay in the workspace and in the saved layout, and `destroy` was never called for it, not even when the tab was closed afterwards. The pane is now closed and `destroy` is called, the same as when the user closes it.
