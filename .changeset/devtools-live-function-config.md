---
'@tanstack/devtools': patch
---

Apply `customTrigger` and `openSourceUrl` passed to `TanStackDevtoolsCore.setConfig` to an already-mounted shell. They used to be read only before mount, so removing `customTrigger` afterwards left an empty trigger button instead of the default one, and adding or swapping either had no effect. Passing either key as `undefined` now clears it, and leaving it out keeps the current value. Settings that are persisted in local storage still only take effect before mount.
