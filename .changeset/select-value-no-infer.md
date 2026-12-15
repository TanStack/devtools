---
'@tanstack/devtools-ui': patch
---

Stop `Select`'s `value` and `onChange` props from widening the inferred option type with `NoInfer`, so `T` is inferred only from `options`. When `options` have literal values, a `value` outside them is now a type error instead of silently widening `T`; an explicit `Select<string>` or `string`-typed options still accept any string.
