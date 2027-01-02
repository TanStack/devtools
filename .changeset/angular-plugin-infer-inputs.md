---
'@tanstack/devtools-utils': minor
---

Infer the inputs of the plugins that `createAngularPlugin` returns from the signal inputs (`input()`, `input.required()` and `model()`) of the component in `render`, also when a function returns or loads it. `Plugin({ label: 1 })` is now an error when `label` takes a string, and so is `Plugin({ lable: 'x' })` when the component has no such input.

All inferred inputs are optional, since the type of an input does not tell whether it is required. Declare the inputs in the type argument, as in `createAngularPlugin<MyInputs>(...)`, to require them or to pass an input with an alias. Components without a signal input accept any inputs, as before, and components with a `protected` or `private` property accept unknown names, since such a property can be an input too.
