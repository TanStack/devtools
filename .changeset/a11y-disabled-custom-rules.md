---
'@tanstack/devtools-a11y': patch
---

Keep auditing the page when a custom rule is disabled. The IDs of the custom rules (`click-handler-on-non-interactive`, `mouse-only-event-handlers` and `static-element-interaction`) were passed to axe-core, which fails on rules it does not know, so every later audit reported no issues. A saved ID of a rule that no longer exists is now ignored too.
