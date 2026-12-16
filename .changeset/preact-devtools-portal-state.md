---
'@tanstack/preact-devtools': patch
---

Keep each plugin's and title's portal container and element in one state entry. Closing a plugin pane still unmounts the plugin right away. There is no behavior change.
