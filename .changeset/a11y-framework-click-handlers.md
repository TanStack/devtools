---
'@tanstack/devtools-a11y': patch
---

Find the click and key handlers of Preact, Vue, Svelte, Solid and Angular. The `click-handler-on-non-interactive` and `static-element-interaction` rules only found those of React, so audits of apps that use the other frameworks can report more issues now.

The message for elements with a `tabindex` but no key handler now only suggests `onKeyDown`, because `keypress` is deprecated.
