---
'@tanstack/solid-devtools': patch
---

Always pass `openSourceUrl` to the devtools core when `config` changes, so removing it after mount clears it instead of keeping the previous value.
