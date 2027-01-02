---
'@tanstack/devtools-utils': patch
---

Accept inputs without the plugin props in the types of the plugins that `createAngularPlugin` returns. `Plugin({ label: 'x' })` and `Plugin(() => ({ label: 'x' }))` no longer require `theme` and `devtoolsOpen`, which the devtools already pass, while the inputs declared in the type argument stay required. A plugin prop declared with a narrower type than the devtools pass, such as `theme: 'dark'`, also stays required. `inputs` itself can only be left out when none of them is required. A plugin that declares required inputs can now also be passed to the `plugins` of `@tanstack/angular-devtools`.

Also reject a plugin prop set to `undefined`, as in `Plugin({ theme: undefined })` or `Plugin(() => ({ theme: undefined }))`, unless the inputs accept it. It passed the type check and overrode the value from the devtools.
