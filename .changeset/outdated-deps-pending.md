---
'@tanstack/devtools-bundler-core': patch
---

Resolve `emitOutdatedDeps` with `null` when the package manager's `outdated` command does not print a list of dependencies as JSON. The promise used to stay pending on empty or invalid output, such as that of Yarn 1, so the Vite and Rspack plugins never sent `package-json-read` to a mounted client. Errors that npm prints as JSON are no longer emitted as outdated dependencies.
