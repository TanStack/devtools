---
'@tanstack/preact-devtools': patch
---

Pass `customTrigger` and `openSourceUrl` to the devtools core when they change after mount. The core was created once and only received `plugins` afterwards, so adding or removing `customTrigger`, or changing `openSourceUrl`, had no effect on a mounted shell. Both keys are now always passed, so removing `customTrigger` brings the default trigger back instead of keeping the initial custom trigger. The trigger wrapper stays the same, so changing only the trigger element does not update the core.
