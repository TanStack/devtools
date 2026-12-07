---
'@tanstack/devtools': patch
---

Stop `TanStackDevtoolsCore.setConfig` from writing the whole init object into the shell settings. It used to spread `plugins`, `config` and `eventBusConfig` into the settings, so `plugins` ended up saved in local storage and a `config` passed before mount was ignored. Now only `config` is merged into the settings and `plugins` updates the plugin list.
