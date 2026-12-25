---
'@tanstack/devtools': patch
'@tanstack/devtools-bundler-core': patch
'@tanstack/devtools-client': patch
'@tanstack/devtools-rspack': patch
'@tanstack/devtools-vite': patch
---

Import marketplace plugins by names that their packages export. Installing the Accessibility, Form or Inertia devtools added an import that does not exist, which broke the app. A registry entry can now set `pluginImport.subpath`, for plugins like `@tanstack/devtools-a11y/react` that are not exported from the package itself. The Accessibility devtools are only added with the correct import if you update your devtools adapter (for example `@tanstack/react-devtools`) together with `@tanstack/devtools-vite` or `@tanstack/devtools-rspack`. Prefetch Heatmap is no longer added to the devtools after it is installed, because it cannot be used as a plugin.

Plugins that the marketplace cannot add on its own, such as the Query, Router and Pacer devtools, now show a disabled "Add Manually" button once installed, instead of an "Add to Devtools" button that always failed. Bumping the version of a package they require no longer shows an error after it worked.
