---
'@tanstack/devtools-utils': patch
---

Accept more lazy `render` functions in the types of `createAngularPlugin`. A component loaded with `.then()`, such as `() => import('./panel').then((m) => m.PanelComponent)`, no longer needs an explicit type argument, and a module with a component as its default export, such as `() => import('./panel')`, is accepted like it already is by `@tanstack/angular-devtools`.
