---
'@tanstack/preact-devtools': patch
---

Keep each plugin's and title's portal container and element in one state entry. Closing a plugin pane still unmounts the plugin right away. A plugin whose `render` changes its mount element's `id` now renders. Before, its container and element were stored under different ids, so it never rendered. Custom titles now unmount when their heading leaves the plugin strip, releasing effects and subscriptions.
