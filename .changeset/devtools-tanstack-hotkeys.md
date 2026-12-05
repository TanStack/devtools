---
'@tanstack/devtools': minor
---

Handle every devtools keyboard shortcut with TanStack Hotkeys.

- `openHotkey` is a hotkey string in TanStack Hotkeys syntax, such as `'Control+~'` (the default) or `'Mod+Shift+D'`. The array form, such as `['Control', '~']`, is deprecated. It still works and converts to a string when the devtools load. Key names convert to the case TanStack Hotkeys uses, so `['Control', 'enter']` becomes `'Control+Enter'`.
- `inspectHotkey` takes modifier names. `CtrlOrMeta` is deprecated in favor of `Mod`, which is Command on macOS and Control on other platforms. The default is `['Shift', 'Alt', 'Mod']`.
- Shortcuts saved in the Settings tab by an older version convert the same way, so they keep working. A saved shortcut that has no TanStack Hotkeys form, such as two keys pressed together, falls back to the config or the default. Before, `CtrlOrMeta` matched either key on every platform. `Mod` matches Command on macOS and Control elsewhere.
- The Settings tab records the open shortcut from a key press, including in the picture-in-picture window, and rejects a shortcut that the app already registered with TanStack Hotkeys.
- Escape no longer closes the devtools when it closes an open dialog or popover of the app, including a dialog built with `role="dialog"` that has focus. Escape while moving a pane with the keyboard cancels the move and leaves the panel open.
- Alt+M for magnetic trigger mode now works on macOS, and it no longer fires while you type in a text field.
- The devtools hotkeys are in the `tanstack-devtools` scope. In an app that also uses TanStack Hotkeys, an enabled devtools hotkey runs instead of the app's global hotkey for the same key, such as Escape while the panel is open. While the app has an exclusive scope active, the devtools hotkeys don't fire and the source inspector stays off, unless the scope sets `exclusive: { allow: ['tanstack-devtools'] }`.
- `@tanstack/hotkeys` is a new dependency, and `@solid-primitives/keyboard` is removed. An app that already uses TanStack Hotkeys shares one hotkey manager with the devtools. `@tanstack/hotkeys` requires Node 20, so `@tanstack/devtools` now declares Node 20 or later.
