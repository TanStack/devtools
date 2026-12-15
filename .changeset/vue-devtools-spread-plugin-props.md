---
'@tanstack/vue-devtools': patch
---

Spread the devtools core's plugin props (`theme`, `devtoolsOpen`) into Vue plugin and title components instead of passing the whole object as the `theme` prop. Plugin components now receive `theme` as a string and also get `devtoolsOpen`; user-provided `props` still take precedence.
