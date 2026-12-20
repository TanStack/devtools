---
'@tanstack/devtools-utils': patch
---

Mount the core devtools of `createAngularPanel` again when the panel's inputs change. The core only received the inputs the panel had when it was first rendered, so a change of the devtools theme or open state never reached it. When an input gets a new value, the previous core is now unmounted and a new one is mounted with the new inputs; new inputs with the same values keep the mounted core. A lazily loaded core is mounted with the inputs the panel has when it resolves, and is no longer mounted when the panel is destroyed before it resolves.
