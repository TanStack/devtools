---
'@tanstack/devtools': patch
---

Ignore keys in the saved `tanstack_devtools_settings` that are not settings. Earlier versions could save `plugins`, `config` and `eventBusConfig` there, and they were loaded back into the settings on every page load. They are now dropped on load and removed from local storage on the next settings save.
