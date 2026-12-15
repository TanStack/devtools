---
'@tanstack/devtools': patch
---

Replace every run of whitespace in generated plugin ids with a dash instead of only the first space. A plugin without an `id` named `'My Cool Plugin'` got the id `'my-cool plugin-0'`, which broke the `#id` selector Vue's `Teleport` uses, so the Vue plugin never rendered. Its id is now `'my-cool-plugin-0'`. The saved layout still holds the old id, so after upgrading such a plugin loses its saved open state and position once and may need to be reopened.
