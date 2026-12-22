---
'@tanstack/devtools-utils': patch
---

Update the core of `createReactPanel` in place when a prop value such as the devtools theme or open state changes. The core was unmounted and mounted again, so the panel lost its state, such as the result of an a11y audit. The new props are now passed to `core.update(props)`. A core without `update`, or one whose `update` returns `false`, is still unmounted and mounted again with the new props.
