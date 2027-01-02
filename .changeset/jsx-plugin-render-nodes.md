---
'@tanstack/react-devtools': patch
'@tanstack/preact-devtools': patch
---

`render`, `name` and `config.customTrigger` now accept every value that React or Preact can render, such as `null`, a string, a number or an array, and functions that return one. They only accepted an element before. A promise is a type error, since React throws on it or suspends the app, and Preact renders nothing. A falsy `customTrigger` keeps the default trigger.
