---
'@tanstack/devtools-a11y': patch
'@tanstack/react-devtools': patch
---

Mark the `@types/react` and `@types/react-dom` peer dependencies as optional. Package managers that install peer dependencies automatically, such as pnpm and npm, added them to projects that do not use React or TypeScript. TypeScript projects that use React keep resolving the types from their own `@types/react`.

The unused `preact` and `vue` peer dependencies of `@tanstack/devtools-a11y` are also removed, since it has no Preact or Vue entry point.
