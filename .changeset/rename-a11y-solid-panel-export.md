---
'@tanstack/devtools-a11y': minor
---

Rename the Solid panel export from `A11yDevtools` to `A11yDevtoolsPanel`.

Breaking for `@tanstack/devtools-a11y/solid`: `A11yDevtools` is no longer exported. Import `A11yDevtoolsPanel` instead. The root entry now uses the same name as `@tanstack/devtools-a11y/solid/production` and the React and Angular entries, so switching between the root and production entries no longer breaks the import. `@tanstack/devtools-a11y/solid/production` also now takes the panel from its own production module, like the other frameworks.
