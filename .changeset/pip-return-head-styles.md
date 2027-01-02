---
'@tanstack/devtools': patch
---

Plugins that are first opened in the detached window keep the `<style>` and `<link rel="stylesheet">` elements they add to its `<head>` when the devtools return to the page. These were lost when the window closed.
