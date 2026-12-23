---
'@tanstack/devtools-a11y': patch
---

Remove the page overlays (highlights and rule tooltips) while the accessibility panel's tab is hidden behind another plugin tab of the same group, draw them again from the last audit when the tab is shown, and do not draw an audit result that arrives while the tab is hidden. This takes effect with a `@tanstack/devtools` version that passes `visible` to plugin `render`.
