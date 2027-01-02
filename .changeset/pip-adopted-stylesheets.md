---
'@tanstack/devtools': patch
---

Plugins keep their styles when the devtools are detached into their own window. Styles added through `document.adoptedStyleSheets`, such as those of the TanStack Query panel, were not copied. Rules in `<style>` elements lost a shorthand with `var()` when a longhand in the same rule overrode part of it, which changed the padding of the Query status buttons.
