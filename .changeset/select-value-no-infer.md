---
'@tanstack/devtools-ui': patch
---

Stop `Select`'s `value` and `onChange` props from widening the inferred option type with `NoInfer`, so a `value` outside `options` is now a type error instead of silently widening `T`.
