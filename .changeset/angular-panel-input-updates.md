---
'@tanstack/devtools-utils': patch
---

Pass changes of the panel's inputs to the core devtools of `createAngularPanel`. The core only received the inputs the panel had when it was first rendered, so a change of the devtools theme or open state never reached it. Now, when an input gets a new value, the core gets the new inputs; new inputs with the same values leave the mounted core as it is. A lazily loaded core is mounted with the inputs the panel has when it resolves, and is no longer mounted when the panel is destroyed before it resolves.
