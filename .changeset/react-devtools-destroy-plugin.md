---
'@tanstack/react-devtools': patch
---

Implement `destroy` for plugins, so a plugin whose pane is closed (or that is removed from `plugins`) is unmounted instead of staying mounted in a detached element with its effects still running. The plugin's own `destroy` is still called. Plugin and title portals are now keyed, so the other plugins are not remounted when one is removed.
