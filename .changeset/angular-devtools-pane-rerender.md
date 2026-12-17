---
'@tanstack/angular-devtools': patch
---

Update a plugin's pane component in place when the devtools render it again into the same container, for example on a theme change, instead of creating another component each time, and destroy the previous pane component when the plugin is rendered into a new container.
