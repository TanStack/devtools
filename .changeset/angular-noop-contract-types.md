---
'@tanstack/devtools-utils': patch
'@tanstack/devtools-a11y': patch
---

Type the no-op panel and plugin returned by `createAngularPanel` and `createAngularPlugin` with the same render contract as the real ones, so entries that switch between them with `isDevMode()` keep a single type. `TanStackDevtoolsAngularPluginRender` now accepts `null`, as `@tanstack/angular-devtools` does, while the `render` option of `createAngularPlugin` still requires a non-null value, and the panel now returns `TanStackDevtoolsAngularPluginRenderFn`, which can be `null`. The root Angular entry of `@tanstack/devtools-a11y` now has the same types as its `production` entry.
