---
'@tanstack/devtools': patch
'@tanstack/devtools-bundler-core': patch
'@tanstack/devtools-client': patch
---

Import marketplace plugins by names that their packages export. Installing the Accessibility, Form or Inertia devtools added an import that does not exist, which broke the app. A registry entry can now set `pluginImport.subpath`, for plugins like `@tanstack/devtools-a11y/react` that are not exported from the package itself. Prefetch Heatmap is no longer added to the devtools after it is installed, because it cannot be used as a plugin.
