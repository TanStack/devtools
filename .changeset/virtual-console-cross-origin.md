---
'@tanstack/devtools-bundler-core': patch
---

Guard virtual-console argument serialization and fallback stringification against throwing `SecurityError` when logging cross-origin `Window` objects or proxies.
