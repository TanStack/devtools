---
'@tanstack/angular-devtools': patch
---

Keep plugin panes and titles mounted when the `plugins`, `config` or `eventBusConfig` input changes. They were destroyed, which also removed their containers from the devtools, so the panes went blank while the components rendered into them again were leaked. Components of plugins that stay are now updated in place, including new `inputs`, and replaced in the same container when the plugin switches to another component class. A pane whose `render` becomes `null` is removed, a lazy `render` that failed or resolved to nothing is tried again on its next render, and inputs that a new plugin no longer passes are reset to `undefined`.
