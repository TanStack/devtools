---
'@tanstack/react-devtools': patch
---

Render the current `config.customTrigger` instead of the one captured when the devtools were created, so changing it after mount updates the rendered trigger.
