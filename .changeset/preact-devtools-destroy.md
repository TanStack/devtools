---
'@tanstack/preact-devtools': patch
---

Unmount a plugin when its pane is closed. The adapter did not implement `destroy`, so the plugin stayed rendered into the detached pane element with its effects still running until the devtools unmounted. `destroy` now removes the plugin's portal and then calls the plugin's own `destroy`.
