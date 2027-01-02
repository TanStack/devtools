---
'@tanstack/angular-devtools': patch
---

Pass `inputs` and the plugin props (`theme`, `devtoolsOpen` and `visible`) to component inputs that have an `alias`. They never received a value, since the adapter set them by the name of their property and Angular only accepts the alias. In `inputs`, such an input can now be passed by its alias or by the name of its property. The alias wins when both are passed.
