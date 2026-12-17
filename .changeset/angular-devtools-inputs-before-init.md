---
'@tanstack/angular-devtools': patch
---

Set a plugin component's inputs before its first change detection, so they are already available in `ngOnInit` and in its first render instead of being `undefined`.
