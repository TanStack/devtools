---
'@tanstack/angular-devtools': patch
---

Mount plugin pane and title components inside the devtools' containers instead of using the containers as their host elements. A component's host bindings, such as `class`, `style` or `id`, overwrote the container's own attributes, and stayed on it after the plugin switched to another component or its `render` became `null`. Each component now gets its own host element in the container, which is removed when the component is destroyed. A functional `render` receives that host element, which fills the pane, instead of the container. A plugin component that should fill the pane can give its host `:host { display: block; height: 100%; }`.
