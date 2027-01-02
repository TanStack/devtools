---
'@tanstack/devtools-a11y': patch
---

Escape element IDs and class names when building CSS selectors for custom accessibility rules. Elements or ancestors with Tailwind utility classes (such as `hover:bg-blue-500`, `w-1/2`, or `p-[10px]`), React `useId()` IDs (`:r1:`), or leading-digit IDs previously produced invalid selectors that threw `SyntaxError` in `document.querySelector` and `document.querySelectorAll`, breaking page overlays and click-to-scroll navigation.
