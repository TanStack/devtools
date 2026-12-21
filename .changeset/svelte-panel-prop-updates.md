---
'@tanstack/devtools-utils': patch
---

`createSveltePanel` now passes changes of panel props such as `theme` and `devtoolsOpen` to the core devtools, which only received the props of its first render. Re-renders that pass the same values do nothing. A core without `update()`, or one whose `update()` returns `false`, is unmounted and mounted again with the new props.
