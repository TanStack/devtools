---
'@tanstack/angular-devtools': patch
---

Spread the devtools core's plugin props (`theme`, `devtoolsOpen`) into Angular plugin title components instead of passing the whole object as the `theme` input. Title components now receive `theme` as a string and also get `devtoolsOpen`; user-provided `inputs` still take precedence.
