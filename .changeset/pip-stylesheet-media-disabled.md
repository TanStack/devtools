---
'@tanstack/devtools': patch
---

Stylesheets keep their `media` and `disabled` state when the devtools are detached into their own window. A `<style media="print">` or a disabled stylesheet on the page used to apply there.
