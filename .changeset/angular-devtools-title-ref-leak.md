---
'@tanstack/angular-devtools': patch
---

Stop Angular plugin title components from accumulating. The devtools core renders a plugin's title again whenever `theme` or the open state changes, and when its strip entry is recreated; each render used to create another component that stayed attached until the whole devtools was torn down. The title component is now updated in place when it is rendered into the same container, and the previous one is destroyed when the container is recreated.
