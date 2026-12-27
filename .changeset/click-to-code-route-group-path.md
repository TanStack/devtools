---
'@tanstack/devtools-bundler-core': patch
'@tanstack/devtools-rspack': patch
'@tanstack/devtools-vite': patch
---

Fix click-to-code in Cursor for paths with shell metacharacters, like route-group folders (`(dashboard)`) or `$` param folders. Cursor's CLI wrapper `eval`s its arguments, so the unquoted path was a shell syntax error; the target is now quoted when Cursor is the editor.
