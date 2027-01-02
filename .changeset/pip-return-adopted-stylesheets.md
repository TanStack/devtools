---
'@tanstack/devtools': patch
---

Plugins that are first opened in the detached window keep their styles when the devtools return to the page. Styles added there through `document.adoptedStyleSheets`, such as those of the TanStack Query panel, were lost when the window closed.
