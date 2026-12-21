---
'@tanstack/solid-devtools': patch
---

`TanStackDevtools` now passes reactive `{ theme, devtoolsOpen }` props to plugin `render` and `name` functions. When the theme or open state changes, the props update in place and the plugin keeps its state, for example an a11y audit result. Before, the plugin was disposed and created again. A component that destructures its props keeps the first values, so read them as `props.theme` instead. A `render` function that reads a prop at its top level still runs again when that prop changes. If rendering the plugin throws, the next call creates it again. Each plugin renders inside its own error boundary, so an error in an effect of the plugin is logged and no longer stops the devtools from updating. After an update throws, the plugin shows its last content until the next call creates it again.
