---
'@tanstack/react-devtools': patch
---

Forward `config.customTrigger` and `config.openSourceUrl` to the core after mount, so adding or removing a custom trigger or changing `openSourceUrl` reaches the already-mounted devtools.
