---
'@tanstack/devtools-a11y': patch
---

Give each loaded config its own `disabledRules` array. The config shared the array of the defaults, so disabling a rule also disabled it in the defaults, and the rule stayed disabled when the panel mounted again with empty storage.
