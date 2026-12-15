---
'@tanstack/angular-devtools': patch
---

Always pass `customTrigger` and `openSourceUrl` to the devtools core when `config` changes, so removing them after mount clears them instead of keeping the previous value.
