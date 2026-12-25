---
'@tanstack/devtools-event-client': patch
---

Connect to an event bus that starts after the client gave up on connecting. Events emitted on the server used to be dropped until the dev server process was restarted, for example after fixing the event bus port in the Vite config.
