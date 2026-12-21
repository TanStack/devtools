---
'@tanstack/devtools-utils': patch
---

Update the core devtools of `createSveltePanel` in place when a plugin prop such as the theme or open state changes. The core was unmounted and mounted again, so its panel lost its state, such as the result of an a11y audit. The new props are now passed to the core's `update()` method; a core without `update()`, or one whose `update()` returns `false`, is still unmounted and mounted again with the new props.
