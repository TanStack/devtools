# @tanstack/devtools

## 0.18.0

### Minor Changes

- [#704](https://github.com/TanStack/devtools/pull/704) [`decdbd5`](https://github.com/TanStack/devtools/commit/decdbd50e9b4fc2b614f6feae3e8286ac35a2876) - Pass `visible` to a plugin's `render`. It is `false` while another tab in the same group is shown, or while the devtools show another destination such as Settings or the Marketplace. Both hide the pane without unmounting it. It is `true` again when the plugin's pane is shown. `render` is called again when it changes. A plugin can use it to stop work that only makes sense on screen, such as overlays it draws on the host page.

### Patch Changes

- [#716](https://github.com/TanStack/devtools/pull/716) [`644a68b`](https://github.com/TanStack/devtools/commit/644a68bbeeb3ff9483f1b8de2d503e4e5b6b95ba) - Toggling a hotkey modifier in the settings keeps the focus on its button.

- [#691](https://github.com/TanStack/devtools/pull/691) [`38df2b6`](https://github.com/TanStack/devtools/commit/38df2b6106663b5a41a32e408f56db183e402aab) - A plugin whose `render` or `name` callback throws no longer halts the devtools shell. The error is logged with a `[TanStack Devtools]` prefix, other plugins keep rendering, pane controls keep working, and the failed callback is tried again on the next render pass.

- [#718](https://github.com/TanStack/devtools/pull/718) [`8c25a2f`](https://github.com/TanStack/devtools/commit/8c25a2f2265f9afb06c5ef67254355d9237041a3) - Dock the floating trigger when a drag is released past the right or bottom edge. The hover and press scale changed the measured size during the drag, so the release could throw the trigger back on screen although the edge tab was shown.

- [#739](https://github.com/TanStack/devtools/pull/739) [`72fa7ad`](https://github.com/TanStack/devtools/commit/72fa7ad655856da62bfafd6f1786152ea00e82cf) - Import marketplace plugins by names that their packages export. Installing the Accessibility, Form or Inertia devtools added an import that does not exist, which broke the app. A registry entry can now set `pluginImport.subpath`, for plugins like `@tanstack/devtools-a11y/react` that are not exported from the package itself. The Accessibility devtools are only added with the correct import if you update your devtools adapter (for example `@tanstack/react-devtools`) together with `@tanstack/devtools-vite` or `@tanstack/devtools-rspack`. Prefetch Heatmap is no longer added to the devtools after it is installed, because it cannot be used as a plugin.

  Plugins that the marketplace cannot add on its own, such as the Query, Router and Pacer devtools, now show a disabled "Add Manually" button once installed, instead of an "Add to Devtools" button that always failed. Bumping the version of a package they require no longer shows an error after it worked.

- [#794](https://github.com/TanStack/devtools/pull/794) [`6ec2aca`](https://github.com/TanStack/devtools/commit/6ec2aca2522bdced6c75441f25a3c69b7a653546) - Plugins keep their styles when the devtools are detached into their own window. Styles added through `document.adoptedStyleSheets`, such as those of the TanStack Query panel, were not copied. Rules in `<style>` elements lost a shorthand with `var()` when a longhand in the same rule overrode part of it, which changed the padding of the Query status buttons.

- [#800](https://github.com/TanStack/devtools/pull/800) [`48b56f7`](https://github.com/TanStack/devtools/commit/48b56f7e9d057b2f6a27ea74bcac12c8ffe49072) - The detached window now gets the styles that detaching the devtools adds. Its panel was missing its own class until another style was added.

- [#797](https://github.com/TanStack/devtools/pull/797) [`c1efac9`](https://github.com/TanStack/devtools/commit/c1efac993a837a963be0207a4c720019d0277b41) - Plugins that are first opened in the detached window keep their styles when the devtools return to the page. Styles added there through `document.adoptedStyleSheets`, such as those of the TanStack Query panel, were lost when the window closed.

- [#798](https://github.com/TanStack/devtools/pull/798) [`87ec128`](https://github.com/TanStack/devtools/commit/87ec128584d7115dbfd1b7e5c5de4b58de00a0cd) - Plugins that are first opened in the detached window keep the `<style>` and `<link rel="stylesheet">` elements they add to its `<head>` when the devtools return to the page. These were lost when the window closed.

- [#799](https://github.com/TanStack/devtools/pull/799) [`88d976c`](https://github.com/TanStack/devtools/commit/88d976cc2fa79c4978729b831ef156d3ac81df80) - Stylesheets keep their `media` and `disabled` state when the devtools are detached into their own window. A `<style media="print">` or a disabled stylesheet on the page used to apply there.

- [#780](https://github.com/TanStack/devtools/pull/780) [`4f49a63`](https://github.com/TanStack/devtools/commit/4f49a63c6cfecf61079716027aa7880d479bbb04) - A plugin title rendered by a `name` function, component or element now uses the theme's text color when it sets no color of its own. It was always black, which made it nearly unreadable in the dark theme.

- Updated dependencies [[`69360a1`](https://github.com/TanStack/devtools/commit/69360a1d586dff330f6b083f1e3da036d79cb5cb), [`e405fe6`](https://github.com/TanStack/devtools/commit/e405fe6560dbae8e6c13366ff5ac572687f28a4f), [`b97a112`](https://github.com/TanStack/devtools/commit/b97a1124539bf8d81e9fcc02bcbcb140e1b06386), [`117e84a`](https://github.com/TanStack/devtools/commit/117e84a112cbb2e84c000e21fe1be60bc70b00e2), [`bf3119e`](https://github.com/TanStack/devtools/commit/bf3119e4c8ee4c8abbe46d79da5c15843a517def), [`e6f39c3`](https://github.com/TanStack/devtools/commit/e6f39c32e45f2cb468417feb0c8802b535fe15de), [`72fa7ad`](https://github.com/TanStack/devtools/commit/72fa7ad655856da62bfafd6f1786152ea00e82cf), [`49b9a7d`](https://github.com/TanStack/devtools/commit/49b9a7d8be509cf26cb4c4e04f93eda220408e08)]:
  - @tanstack/devtools-event-bus@0.5.0
  - @tanstack/devtools-client@0.0.9

## 0.17.2

### Patch Changes

- [#646](https://github.com/TanStack/devtools/pull/646) [`6b77ed4`](https://github.com/TanStack/devtools/commit/6b77ed426c857e236533e4677b0091776a19ece8) - Replace every run of whitespace in generated plugin ids with a dash instead of only the first space. A plugin without an `id` named `'My Cool Plugin'` got the id `'my-cool plugin-0'`, which broke the `#id` selector Vue's `Teleport` uses, so the Vue plugin never rendered. Its id is now `'my-cool-plugin-0'`. The saved layout still holds the old id, so after upgrading such a plugin loses its saved open state and position once and may need to be reopened.

- [#649](https://github.com/TanStack/devtools/pull/649) [`eeaf0ce`](https://github.com/TanStack/devtools/commit/eeaf0ce4a9b278b0ccc90567e0eea7a81807cf4a) - Add SWR Devtools (`swr-devtools-react`) to the plugin marketplace registry.

- [#655](https://github.com/TanStack/devtools/pull/655) [`ee32afb`](https://github.com/TanStack/devtools/commit/ee32afb3dc8011242358bfee17e185fecc0614aa) - Call the optional `destroyTitle` hook when the plugin strip removes a heading so adapters can unmount custom titles when a pane opens. Report pane and title cleanup errors without interrupting shutdown. Dispose the shell even if stopping the event bus fails and allow the core to remount after a disposal error.

- [#516](https://github.com/TanStack/devtools/pull/516) [`e530cc2`](https://github.com/TanStack/devtools/commit/e530cc2ec7a4ce62f524f0913e19803c633f43b4) - Claim the source inspector's click in the capture phase so inspecting an element no longer also activates it, and still works inside a modal or dropdown that stops click propagation.

- [#580](https://github.com/TanStack/devtools/pull/580) [`ebc290a`](https://github.com/TanStack/devtools/commit/ebc290a9dcb2b838ea53ba6dc3ba661b2e8d5708) - Keep app dialogs interactive when the required URL flag hides the devtools panel in modal mode.

- [#581](https://github.com/TanStack/devtools/pull/581) [`157aada`](https://github.com/TanStack/devtools/commit/157aada9fabe26e4b8a167e23cb98fabaef0d1d0) - Keep the resize separator keyboard-focusable when Devtools is open and remove the closed panel from the tab order.

## 0.17.1

### Patch Changes

- [#631](https://github.com/TanStack/devtools/pull/631) [`908e24a`](https://github.com/TanStack/devtools/commit/908e24a7af4e00447ab1060cb20087e80b56d929) - Apply `customTrigger` and `openSourceUrl` passed to `TanStackDevtoolsCore.setConfig` to an already-mounted shell. They used to be read only before mount, so removing `customTrigger` afterwards left an empty trigger button instead of the default one, and adding or swapping either had no effect. Passing either key as `undefined` now clears it, and leaving it out keeps the current value. Settings that are persisted in local storage still only take effect before mount.

- [#626](https://github.com/TanStack/devtools/pull/626) [`70adbda`](https://github.com/TanStack/devtools/commit/70adbdab109df2dfc9f3a2b796672b33b39c2bb3) - Close the pane of a plugin that is removed from `plugins` while it is open. Its pane and tab used to stay in the workspace and in the saved layout, and `destroy` was never called for it, not even when the tab was closed afterwards. The pane is now closed and `destroy` is called, the same as when the user closes it.

- [#625](https://github.com/TanStack/devtools/pull/625) [`3041c48`](https://github.com/TanStack/devtools/commit/3041c48e3458dd10996d84a08047fc6378962144) - Stop `TanStackDevtoolsCore.setConfig` from writing the whole init object into the shell settings. It used to spread `plugins`, `config` and `eventBusConfig` into the settings, so `plugins` ended up saved in local storage and a `config` passed before mount was ignored. Now only `config` is merged into the settings and `plugins` updates the plugin list.

- [#641](https://github.com/TanStack/devtools/pull/641) [`0c12637`](https://github.com/TanStack/devtools/commit/0c1263722208cd97dbda060facb8412d5adbb424) - Ignore keys in the saved `tanstack_devtools_settings` that are not settings. Earlier versions could save `plugins`, `config` and `eventBusConfig` there, and they were loaded back into the settings on every page load. They are now dropped on load and removed from local storage on the next settings save.

## 0.17.0

### Minor Changes

- [#563](https://github.com/TanStack/devtools/pull/563) [`560cbec`](https://github.com/TanStack/devtools/commit/560cbec67149068e08671d89f3626019f255232b) - Move the devtools to Solid 2.
  - `@tanstack/devtools` bundles its own production copy of Solid 2. It works the same in React, Vue, Svelte, Angular, Preact, Solid 1 and Solid 2 apps, and it adds no Solid warnings to the app's console. It no longer installs `solid-js`, `@solidjs/web` or `@tanstack/devtools-ui`.
  - `@tanstack/solid-devtools` works in Solid 1 (`solid-js` 1.9.13 or later) and Solid 2 apps.
  - `@tanstack/devtools-ui`, `@tanstack/devtools-a11y` and `@tanstack/devtools-utils/solid` use Solid 2 (`solid-js` and `@solidjs/web` 2.0.0 or later). In a Solid 1 app built with `vite-plugin-solid`, these versions stop the dev server, because the plugin gives every package the app's copy of `solid-js`. Solid 1 apps stay on `@tanstack/devtools-a11y` 0.2.x and `@tanstack/devtools-utils` 0.7.x.
  - `@tanstack/devtools-ui` and `@tanstack/devtools-a11y` need Node 22.12 or later, the same as Solid 2.
  - Panels built on `@tanstack/devtools-ui` 0.7.x keep working in React and Solid 1 apps. Moving a panel to `@tanstack/devtools-ui` 0.8 means moving it to Solid 2.

### Patch Changes

- [#371](https://github.com/TanStack/devtools/pull/371) [`e672e44`](https://github.com/TanStack/devtools/commit/e672e444a6cbf3f3e4acce57ad8167b0abcc2a74) - Remove the solid-js peer dependency from `@tanstack/devtools` and `@tanstack/devtools-ui`. Both keep solid-js as a regular dependency, so panels from libraries on either Solid 1 or Solid 2 can be mounted in the shell.

## 0.16.0

### Minor Changes

- [#549](https://github.com/TanStack/devtools/pull/549) [`8b3a032`](https://github.com/TanStack/devtools/commit/8b3a032c4709ecad6e3166c25627c326373d4142) - Add the `hideInAutomation` config option. When it is `true`, the devtools do not render in a browser that automation drives (Playwright, Cypress, Selenium), detected by `navigator.webdriver`. This keeps the devtools out of end-to-end test selectors. The default is `false`.

- [#550](https://github.com/TanStack/devtools/pull/550) [`7b5f1ee`](https://github.com/TanStack/devtools/commit/7b5f1eef8b9ac990cb4604f93a499581e1f3a5fb) - Add the `openAsModal` config option. A dialog opened with `dialog.showModal()` makes the devtools inert. With this option, the open panel moves on top of such a dialog and takes input, and the app dialog is inert until the panel closes. Open the panel with the open hotkey while the dialog is open.

### Patch Changes

- [#544](https://github.com/TanStack/devtools/pull/544) [`f315fe8`](https://github.com/TanStack/devtools/commit/f315fe821b879bfadb1d38ce0d5c1c5ff3d8e988) - Listen to `pointermove` on the trigger buttons directly instead of through Solid's event delegation. The delegated document handler left `event.currentTarget` on `<html>` for every later `pointermove` listener, which broke libraries such as react-resizable-panels.

- [#542](https://github.com/TanStack/devtools/pull/542) [`9c58288`](https://github.com/TanStack/devtools/commit/9c58288d01882cac321ac176b3b664ac94a3ccf8) - Remove the `intent` bin from the published packages. It took over `node_modules/.bin/intent` from `@tanstack/intent` and imported the removed `@tanstack/intent/intent-library` subpath. The packages now have the `tanstack-intent` keyword, which current `@tanstack/intent` uses to find their skills.

- [#543](https://github.com/TanStack/devtools/pull/543) [`bbe529a`](https://github.com/TanStack/devtools/commit/bbe529ad6420c44cc56f01d14c3d660cd367f037) - Require solid-js 1.9.13 or later. Our compiled output imports `use` from `solid-js/web`, and the server build of solid-js 1.9.12 and earlier does not export it. Before this fix, SSR apps with an older solid-js in their lockfile could not start the dev server.

- [#557](https://github.com/TanStack/devtools/pull/557) [`f4ca00c`](https://github.com/TanStack/devtools/commit/f4ca00c9e856ac954be11bfbcdbc94d33aca7355) - Cap the `solid-js` peer range at `^1`. The previous open-ended `>=` range would accept Solid 2.0.0 once it is released, but these packages are built against Solid 1 and do not work with Solid 2.

- Updated dependencies [[`bbe529a`](https://github.com/TanStack/devtools/commit/bbe529ad6420c44cc56f01d14c3d660cd367f037), [`f4ca00c`](https://github.com/TanStack/devtools/commit/f4ca00c9e856ac954be11bfbcdbc94d33aca7355)]:
  - @tanstack/devtools-ui@0.7.2

## 0.15.0

### Minor Changes

- [#521](https://github.com/TanStack/devtools/pull/521) [`45f39ee`](https://github.com/TanStack/devtools/commit/45f39ee91e8b4c04c79226cb3171b5686b782b35) - Implement the hot corner feature for the trigger edge dock.

### Patch Changes

- [#515](https://github.com/TanStack/devtools/pull/515) [`02a67f1`](https://github.com/TanStack/devtools/commit/02a67f14ac6ae4569f9bb26f682467f599415210) - Reset splitter panes on double-click

- [#517](https://github.com/TanStack/devtools/pull/517) [`589304f`](https://github.com/TanStack/devtools/commit/589304f46110a6f1b7370c8cfed97459e83f6069) - Add `openSourceUrl` to the devtools config so the source inspector's click can reach an editor endpoint other than the one `@tanstack/devtools-vite` serves.

- [#529](https://github.com/TanStack/devtools/pull/529) [`dc61e1e`](https://github.com/TanStack/devtools/commit/dc61e1ea21a7fc57dfeab6ee6f212b57aea79447) - Keep the floating trigger at the same relative spot when the window size changes. The trigger now stores its spot as a percent of the free space, so it stays in its corner and never moves off-screen.

## 0.14.2

### Patch Changes

- [#509](https://github.com/TanStack/devtools/pull/509) [`4ecd46e`](https://github.com/TanStack/devtools/commit/4ecd46e2f910fb41f6269927880a0e5c47baeecb) - Install Neodrag's required core peer dependency so consumers do not need to add it themselves.

## 0.14.1

### Patch Changes

- [#510](https://github.com/TanStack/devtools/pull/510) [`cf8e678`](https://github.com/TanStack/devtools/commit/cf8e67875cca6d7e59ebb41db3fdbf98225b0c15) - Persist the folded plugin strip across reloads so it does not steal height back on refresh.

- [#510](https://github.com/TanStack/devtools/pull/510) [`cf8e678`](https://github.com/TanStack/devtools/commit/cf8e67875cca6d7e59ebb41db3fdbf98225b0c15) - Use the rainbow palm favicon as the default trigger mark, default the trigger to floating, and make pane gutters follow the pointer instead of compounding each drag move.

- [#510](https://github.com/TanStack/devtools/pull/510) [`cf8e678`](https://github.com/TanStack/devtools/commit/cf8e67875cca6d7e59ebb41db3fdbf98225b0c15) - Give plugin tabs a small inset in a rounded card, keep pane gutters visible at rest, and theme the panel scrollbars.

- Updated dependencies [[`2df2e04`](https://github.com/TanStack/devtools/commit/2df2e04080cb5f8a46d11c0466ec4fc763095bc2), [`cf8e678`](https://github.com/TanStack/devtools/commit/cf8e67875cca6d7e59ebb41db3fdbf98225b0c15)]:
  - @tanstack/devtools-event-bus@0.4.3
  - @tanstack/devtools-ui@0.7.1

## 0.14.0

### Minor Changes

- [#492](https://github.com/TanStack/devtools/pull/492) [`a46d1f5`](https://github.com/TanStack/devtools/commit/a46d1f59599c679a28208e6bba4b8d913b3ea8d2) - feat: arrange plugin panes in splits and stacked tabs, drag and resize them, and raise the limit to eighteen

  The Plugins destination is now a workspace instead of a fixed row. Panes can sit side by side, above and below each other, or stacked as tabs in one group, and the arrangement is a tree that persists across reloads along with each pane's size and which tab is selected. Up to eighteen plugins can be open, up from three, because a stacked tab costs no space.

  Drag a pane's tab onto the edge of another pane to split it, onto its middle to stack, or onto another tab bar to move it there. Drag the gutter between two panes to resize: one grows by exactly what the other loses, and neither can shrink below a readable minimum. Where the panel is too short to split without leaving an unreadable cell, the same drop becomes a stacked tab rather than being refused. The tab being carried follows the cursor, and a highlight shows where it will land.

  The Plugins strip now lists only the plugins that are _not_ open, so each plugin has exactly one control: its strip entry while closed, its pane tab once open. Entries can be dragged out of the strip to place a pane exactly where you want it instead of appending it, including onto an empty workspace, where it takes the whole area. The strip folds itself away once everything is open and returns when a plugin closes.

  Every one of those actions has a keyboard equivalent, because the pointer gestures are suppressed while the panel is detached into a picture-in-picture window. `Enter` picks a pane up, the arrow keys choose where it goes, `Enter` drops it and `Escape` puts it back; gutters take arrow keys, `Shift`-arrow and `Home`/`End`, the same pattern the whole-panel resizer already used. Picking up and dropping is announced to screen readers.

  For plugin authors, two guarantees are now explicit. A pane's mount node is never removed from the document while the plugin is open, whatever the user does to the layout, so an `<iframe>` will not reload and a `<canvas>` will not lose its context. And `destroy` is called exactly once, when the plugin closes, before the node is detached — not when a pane is moved, resized, or hidden by navigating to another destination.

  `state.activePlugins` in `localStorage` is superseded by `state.layout`. Existing state is migrated on first read, reopening as a single group in the order it recorded, and an arrangement that cannot be read is repaired rather than throwing: unknown plugin ids are dropped, empty groups close up, and a wholly unusable entry falls back to reopening whatever plugins it can still identify.

- [#492](https://github.com/TanStack/devtools/pull/492) [`a46d1f5`](https://github.com/TanStack/devtools/commit/a46d1f59599c679a28208e6bba4b8d913b3ea8d2) - feat: apply TanStack branding and the compact Workbench layout across core, shared UI, and accessibility Devtools

  The Workbench now separates chrome from canvas: the header and the secondary strips paint the brand surface and share one 16px gutter with the content below them. The palm emblem is inline SVG instead of a filtered raster, plugin destinations get a real empty state, and the Marketplace, SEO, and Settings destinations drop their competing accent colours in favour of the semantic theme.

  The secondary strip gets a pull tab on its bottom edge that folds the strip away behind the header, leaving the panel height and the destination content untouched. It only appears on destinations that have a strip.

  The SEO tab's `<head>` watcher no longer reports `<style>` tags. It observes attributes and character data across the whole `<head>` subtree, and a CSS-in-JS library rewrites a `<style>` tag there on every render — so an SEO analysis triggered a re-render, the re-render emitted CSS, and the CSS triggered another analysis. Stylesheets carry no SEO metadata, so they are filtered out.

  Fixes along the way: the resize handle had grown to 24px and sat on top of the header, so a press aimed at a header button started a resize instead of clicking; the Marketplace settings drawer was `position: fixed` and covered the host page instead of the Workbench; the floating trigger lost its brand fill on hover and its transition was overridden away; the "New" ribbon on a plugin card overlapped the card icon; scroll gestures inside the panel chained on to the host page; and the hotkey editor showed each shortcut's description as its heading and never rendered its title.

### Patch Changes

- Updated dependencies [[`a46d1f5`](https://github.com/TanStack/devtools/commit/a46d1f59599c679a28208e6bba4b8d913b3ea8d2)]:
  - @tanstack/devtools-ui@0.7.0

## 0.13.0

### Minor Changes

- [#485](https://github.com/TanStack/devtools/pull/485) [`d061f0c`](https://github.com/TanStack/devtools/commit/d061f0cc3cd64101edd176ac097e2f0048035ac5) - Add a floating trigger mode. Set `triggerMode: 'floating'` (or choose it under
  Settings → Trigger Mode) to drag the devtools trigger anywhere on screen with
  the left mouse button. Releasing a drag with velocity throws it — it glides with
  momentum and springs back off the screen edges. The trigger is always kept
  within a padded, on-screen area (it can never end up off-screen) and its
  position is persisted to local storage.

## 0.12.5

### Patch Changes

- [#477](https://github.com/TanStack/devtools/pull/477) [`ea3c674`](https://github.com/TanStack/devtools/commit/ea3c6749b07f4328f1c9cb352c05135aa773a22f) - fix: rename Solid `use*` primitives to `create*` so React Compiler doesn't transform them

  The devtools packages are written in Solid but used React-style naming (`useStyles`, `useTheme`, `useDevtoolsState`, …) for their custom primitives. When an app enables React Compiler, the compiler matches the `use*` naming convention and transforms/optimizes this Solid code as if it were React, breaking the panel (it is Solid JSX, not React).

  All custom Solid primitives in `@tanstack/devtools`, `@tanstack/devtools-ui`, and `@tanstack/devtools-a11y` are renamed from `use*` to `create*`, and Solid's own `useContext` / `@solid-primitives` `useKeyDownList` are imported under non-`use` aliases (`getContext`, `getKeyDownList`).

  Breaking for `@tanstack/devtools-ui`: the exported `useTheme` is renamed to `createTheme`.

- Updated dependencies [[`7114ecd`](https://github.com/TanStack/devtools/commit/7114ecd285d9df776fb63595b82cf979adafd51c), [`ea3c674`](https://github.com/TanStack/devtools/commit/ea3c6749b07f4328f1c9cb352c05135aa773a22f)]:
  - @tanstack/devtools-ui@0.6.0
  - @tanstack/devtools-client@0.0.8

## 0.12.4

### Patch Changes

- [#456](https://github.com/TanStack/devtools/pull/456) [`cc8c81b`](https://github.com/TanStack/devtools/commit/cc8c81b9e2e26596dc27a87bba6954b3821145a7) - Allow direct-mounted plugin panels to inherit full height for embedded scrolling.

## 0.12.3

### Patch Changes

- [#466](https://github.com/TanStack/devtools/pull/466) [`73983a7`](https://github.com/TanStack/devtools/commit/73983a7d7e8eaa8800322f476130df3ed4329685) - Fix the plugin marketplace rendering empty ("No additional plugins available")
  when it should list installable plugins.

  - The client event bus no longer silently drops events emitted while its
    WebSocket is still connecting. Such events are now queued and flushed once
    the socket opens, so the marketplace's `mounted` request reliably reaches the
    server bus.
  - The marketplace now re-requests `package.json` every time it is opened and
    retries until the data arrives, so re-opening always re-fetches the plugin
    list.
  - Added TanStack AI Devtools (`@tanstack/react-ai-devtools`) to the plugin
    marketplace registry.

- Updated dependencies [[`73983a7`](https://github.com/TanStack/devtools/commit/73983a7d7e8eaa8800322f476130df3ed4329685)]:
  - @tanstack/devtools-client@0.0.7
  - @tanstack/devtools-ui@0.5.3
  - @tanstack/devtools-event-bus@0.4.2

## 0.12.2

### Patch Changes

- Updated dependencies [[`015b733`](https://github.com/TanStack/devtools/commit/015b7336860856daf33c59ce09b7a4585e190afd)]:
  - @tanstack/devtools-ui@0.5.2

## 0.12.1

### Patch Changes

- Add inertia 3 devtool to registry ([#420](https://github.com/TanStack/devtools/pull/420))

## 0.12.0

### Minor Changes

- Adds copy path feature and config to devtools source inspector ([#419](https://github.com/TanStack/devtools/pull/419))

## 0.11.2

### Patch Changes

- Fix duplicate Devtools UI rendering when React StrictMode is enabled. ([#404](https://github.com/TanStack/devtools/pull/404))

## 0.11.1

### Patch Changes

- Restore plugin scroll ([#406](https://github.com/TanStack/devtools/pull/406))

- Implemented a new SERP (Search Engine Results Page) section in the SEO tab. This update introduces desktop and mobile preview of search results. It displays the current site's favicon, title and description while displaying errors and issues when they are not found or they exceed the character limit. ([#373](https://github.com/TanStack/devtools/pull/373))

## 0.11.0

### Minor Changes

- Change the way props are passed to the plugins ([#319](https://github.com/TanStack/devtools/pull/319))

### Patch Changes

- Adds tanstack Devtool plugin. PR also includes some minor patches ([#326](https://github.com/TanStack/devtools/pull/326))

- Updated dependencies [[`d11aaf9`](https://github.com/TanStack/devtools/commit/d11aaf99faa6f3db538f88e289baef3a7e487bf8), [`7c33985`](https://github.com/TanStack/devtools/commit/7c339855988d03896cb42d00eeb555750a3a1aff)]:
  - @tanstack/devtools-ui@0.5.1

## 0.10.14

### Patch Changes

- Include skills/ directory in npm publish so `npx @tanstack/intent install` can discover them ([#379](https://github.com/TanStack/devtools/pull/379))

## 0.10.13

### Patch Changes

- Add @tanstack/intent agent skills for AI coding agents ([#377](https://github.com/TanStack/devtools/pull/377))

## 0.10.12

### Patch Changes

- Fix Rspack compatibility by avoiding direct `import.meta` access patterns and add a regression test to prevent reintroduction. ([#349](https://github.com/TanStack/devtools/pull/349))

## 0.10.11

### Patch Changes

- Fix issues with bundling solid ([#367](https://github.com/TanStack/devtools/pull/367))

## 0.10.10

### Patch Changes

- Updated dependencies [[`b3e375f`](https://github.com/TanStack/devtools/commit/b3e375f1b09f69f36bd7b8e6f10197af1aa7fd2a), [`a629bc3`](https://github.com/TanStack/devtools/commit/a629bc3927ddb035a5c5f1104a975e1d8ddeaaf9)]:
  - @tanstack/devtools-ui@0.5.0

## 0.10.9

### Patch Changes

- Updated dependencies [[`cf23787`](https://github.com/TanStack/devtools/commit/cf23787b9669e8999c5b2916a24c4d86231034b3)]:
  - @tanstack/devtools-client@0.0.6

## 0.10.8

### Patch Changes

- Changed default `inspectHotkey` from `["Shift", "CtrlOrMeta"]` to `["Shift", "Alt", "CtrlOrMeta"]` to avoid conflicts with browser shortcuts (Ctrl/Cmd + Shift + Click opens links in new tabs). ([#357](https://github.com/TanStack/devtools/pull/357))

## 0.10.7

### Patch Changes

- prevent sidebar icons from collapsing ([#352](https://github.com/TanStack/devtools/pull/352))

## 0.10.6

### Patch Changes

- Updated dependencies [[`da41a59`](https://github.com/TanStack/devtools/commit/da41a598a94fbab0b4d4515345059c5ed62ae6fd)]:
  - @tanstack/devtools-event-bus@0.4.1

## 0.10.5

### Patch Changes

- Fix a UI bug ([#337](https://github.com/TanStack/devtools/pull/337))

## 0.10.4

### Patch Changes

- Ignore the hotkey while focus is in an editable element by guarding the createShortcut callback ([#325](https://github.com/TanStack/devtools/pull/325))

## 0.10.3

### Patch Changes

- fix issue with popups in non-vite environments ([#312](https://github.com/TanStack/devtools/pull/312))

## 0.10.2

### Patch Changes

- fix issue with popup window ([#305](https://github.com/TanStack/devtools/pull/305))

## 0.10.1

### Patch Changes

- Updated dependencies [[`bf1d590`](https://github.com/TanStack/devtools/commit/bf1d590c34d578193457e4cba6f714b4acb72b00)]:
  - @tanstack/devtools-event-bus@0.4.0

## 0.10.0

### Minor Changes

- modifies default hotkey to be Control ~, replacing Shift A ([#291](https://github.com/TanStack/devtools/pull/291))

## 0.9.2

### Patch Changes

- Allow config on the height of the panel ([#294](https://github.com/TanStack/devtools/pull/294))

## 0.9.1

### Patch Changes

- Updated dependencies []:
  - @tanstack/devtools-client@0.0.5

## 0.9.0

### Minor Changes

- add inspectHotkey to devtools configuration ([#275](https://github.com/TanStack/devtools/pull/275))

## 0.8.2

### Patch Changes

- feat: vue devtools ([#226](https://github.com/TanStack/devtools/pull/226))

## 0.8.1

### Patch Changes

- fixed an issue where SourceInspector was not working when the app is served to a subpath ([#249](https://github.com/TanStack/devtools/pull/249))

## 0.8.0

### Minor Changes

- added optional trigger component in config ([#228](https://github.com/TanStack/devtools/pull/228))

  removed trigger image setting completely

### Patch Changes

- add the ability to open up devtools programatically ([#250](https://github.com/TanStack/devtools/pull/250))

- Updated dependencies [[`f02a894`](https://github.com/TanStack/devtools/commit/f02a8941e7f0f0cfe44ffb370391267261f31f4e)]:
  - @tanstack/devtools-client@0.0.4

## 0.7.0

### Minor Changes

- add defaultOpen to plugins ([#245](https://github.com/TanStack/devtools/pull/245))

## 0.6.24

### Patch Changes

- Add featured section to marketplace ([#238](https://github.com/TanStack/devtools/pull/238))
  Add third-party Prefetch Heatmap plugin to marketplace registry(metadata-only)

## 0.6.23

### Patch Changes

- Updated dependencies [[`1db2215`](https://github.com/TanStack/devtools/commit/1db22151ac1738f7dc3b6c3eaa4b4bf58aabc331)]:
  - @tanstack/devtools-ui@0.4.4

## 0.6.22

### Patch Changes

- Updated dependencies [[`d0567fc`](https://github.com/TanStack/devtools/commit/d0567fc9b710bec50bce1457e195091ddbe65cac)]:
  - @tanstack/devtools-event-bus@0.3.3

## 0.6.21

### Patch Changes

- Added plugin marketplace functionality into devtools ([#216](https://github.com/TanStack/devtools/pull/216))

- Updated dependencies [[`0b4a4a9`](https://github.com/TanStack/devtools/commit/0b4a4a9e57f3be7079166198f3e69fedd15c5b5d)]:
  - @tanstack/devtools-client@0.0.3
  - @tanstack/devtools-ui@0.4.3

## 0.6.20

### Patch Changes

- update UI appearance ([#211](https://github.com/TanStack/devtools/pull/211))

- Updated dependencies [[`b2f8944`](https://github.com/TanStack/devtools/commit/b2f8944ebf3597179d60ce11fb0ef71b4858dc34)]:
  - @tanstack/devtools-ui@0.4.2

## 0.6.19

### Patch Changes

- Number of improvements to various parts of the DevTools: ([#162](https://github.com/TanStack/devtools/pull/162))
  - Update event client to allow users to disable it
  - Allow trigger to be completely hidden
  - Add a new package `@tanstack/devtools-client` to allow users to listen to events we emit from Vite.
  - Fix bugs inside of the DevTools like plugins being nuked on page refresh.

## 0.6.18

### Patch Changes

- Updated dependencies [[`d0ecf3e`](https://github.com/TanStack/devtools/commit/d0ecf3ec5b58b94d20d2a9131e0ffaff2ac72f7a)]:
  - @tanstack/devtools-ui@0.4.1

## 0.6.17

### Patch Changes

- fix import.meta usage in rsbuild ([#203](https://github.com/TanStack/devtools/pull/203))

## 0.6.16

### Patch Changes

- Updated dependencies [[`d409810`](https://github.com/TanStack/devtools/commit/d40981035da7f7be1dceef3770aafad243921b46)]:
  - @tanstack/devtools-ui@0.4.0

## 0.6.15

### Patch Changes

- add `workerd` export condition ([#193](https://github.com/TanStack/devtools/pull/193))

## 0.6.14

### Patch Changes

- improve devtools removal and fix issues with css ([#148](https://github.com/TanStack/devtools/pull/148))

## 0.6.13

### Patch Changes

- add option to change trigger image ([#138](https://github.com/TanStack/devtools/pull/138))

## 0.6.12

### Patch Changes

- improve open-source by using location origin ([#132](https://github.com/TanStack/devtools/pull/132))

- Updated dependencies [[`c463e10`](https://github.com/TanStack/devtools/commit/c463e1083771b8fce2ea30aa999aa36ea4040f7f)]:
  - @tanstack/devtools-ui@0.3.5

## 0.6.11

### Patch Changes

- Adds split panel functionality to the devtools panel, allowing multiple instances of devtools to be shown. ([#90](https://github.com/TanStack/devtools/pull/90))

## 0.6.10

### Patch Changes

- remove peer dep on devtools-ui ([#119](https://github.com/TanStack/devtools/pull/119))

## 0.6.9

### Patch Changes

- add new tantack logo ([#113](https://github.com/TanStack/devtools/pull/113))

## 0.6.8

### Patch Changes

- Changed package.json exports to allow safe usage in ssr environments ([#109](https://github.com/TanStack/devtools/pull/109))

## 0.6.7

### Patch Changes

- Updated dependencies [[`82a7617`](https://github.com/TanStack/devtools/commit/82a7617559777940cc6c96363112fd8c3d5d7dd5)]:
  - @tanstack/devtools-event-bus@0.3.2

## 0.6.6

### Patch Changes

- add peer dep to devtools ([#103](https://github.com/TanStack/devtools/pull/103))

- fix issue with window not defined ([#103](https://github.com/TanStack/devtools/pull/103))

## 0.6.5

### Patch Changes

- fix bug with https server ([#100](https://github.com/TanStack/devtools/pull/100))

## 0.6.4

### Patch Changes

- added support for dark/light mode ([#96](https://github.com/TanStack/devtools/pull/96))

- Updated dependencies [[`59ecdb6`](https://github.com/TanStack/devtools/commit/59ecdb663cb9410fabf507df684d767c1d4edf11)]:
  - @tanstack/devtools-ui@0.3.4

## 0.6.3

### Patch Changes

- improvements for tree view, added icons to devtools-ui, extracted components out of devtools core into ui, panel header ([#94](https://github.com/TanStack/devtools/pull/94))

- Updated dependencies [[`442d2ce`](https://github.com/TanStack/devtools/commit/442d2ce1883b4517398e2890f4180b622765148d)]:
  - @tanstack/devtools-ui@0.3.3

## 0.6.2

### Patch Changes

- Updated dependencies [[`f85fcf5`](https://github.com/TanStack/devtools/commit/f85fcf5f73fdca80297707b8eb4211a7a1308aa1)]:
  - @tanstack/devtools-event-bus@0.3.1

## 0.6.1

### Patch Changes

- consolidate styles into devtools-ui ([#83](https://github.com/TanStack/devtools/pull/83))

- Updated dependencies [[`fc02e84`](https://github.com/TanStack/devtools/commit/fc02e849dd4a00e2e96d867d4c78dabac9989610)]:
  - @tanstack/devtools-ui@0.3.2

## 0.6.0

### Minor Changes

- add seo tab and improve UX of plugins tab ([#80](https://github.com/TanStack/devtools/pull/80))

## 0.5.1

### Patch Changes

- fix issue with react-router and delegated events ([#75](https://github.com/TanStack/devtools/pull/75))

## 0.5.0

### Minor Changes

- removed CJS support, added detached mode to devtools ([#70](https://github.com/TanStack/devtools/pull/70))

### Patch Changes

- Updated dependencies [[`9feb9c3`](https://github.com/TanStack/devtools/commit/9feb9c33517bda2e515b00d423bedab2502c9981)]:
  - @tanstack/devtools-event-bus@0.3.0

## 0.4.5

### Patch Changes

- fix console log ([#58](https://github.com/TanStack/devtools/pull/58))

## 0.4.4

### Patch Changes

- Add go to source functionality to devtools ([#56](https://github.com/TanStack/devtools/pull/56))

## 0.4.3

### Patch Changes

- improve devtools shortcut handling ([#49](https://github.com/TanStack/devtools/pull/49))

## 0.4.2

### Patch Changes

- Updated dependencies [[`a7c5601`](https://github.com/TanStack/devtools/commit/a7c5601607a8f2ee293f23f10f434c623f0b7761)]:
  - @tanstack/devtools-event-bus@0.2.2

## 0.4.1

### Patch Changes

- Updated dependencies [[`adad021`](https://github.com/TanStack/devtools/commit/adad0217e25044993bc24f19cd06ce546433b5ba)]:
  - @tanstack/devtools-ui@0.3.1

## 0.4.0

### Minor Changes

- Change the TanStackDevtools export ([#40](https://github.com/TanStack/devtools/pull/40))

## 0.3.2

### Patch Changes

- fix the height of the mounted container ([#38](https://github.com/TanStack/devtools/pull/38))

## 0.3.1

### Patch Changes

- Updated dependencies [[`5372697`](https://github.com/TanStack/devtools/commit/5372697a58bfd60f4c25f0d3f7291c2d1b473b09)]:
  - @tanstack/devtools-ui@0.3.0

## 0.3.0

### Minor Changes

- extracted common UI components into a separate package ([#23](https://github.com/TanStack/devtools/pull/23))

### Patch Changes

- Updated dependencies [[`f9b97df`](https://github.com/TanStack/devtools/commit/f9b97dfbfdb3b6eccf51cba2655b8bd542f21bfa)]:
  - @tanstack/devtools-ui@0.2.2

## 0.2.1

### Patch Changes

- Updated dependencies [[`f62bdf9`](https://github.com/TanStack/devtools/commit/f62bdf903591fad15cccab93290a95c194c99b51)]:
  - @tanstack/devtools-event-bus@0.2.1

## 0.2.0

### Minor Changes

- Added event bus functionality into @tanstack/devtools ([#11](https://github.com/TanStack/devtools/pull/11))
  - @tanstack/devtools now comes with an integrated Event Bus on the Client.
  - The Event Bus allows for seamless communication between different parts of your running application
    without tight coupling.
  - Exposed APIs for publishing and subscribing to events.
  - Added config for the client event bus

### Patch Changes

- Updated dependencies [[`77e2f6e`](https://github.com/TanStack/devtools/commit/77e2f6e8d3d5cc82b8d37fcc00c01078e9960003)]:
  - @tanstack/devtools-event-bus@0.2.0

## 0.1.1

### Patch Changes

- Updated the JSdoc descriptions for easier usage ([#8](https://github.com/TanStack/devtools/pull/8))

## 0.1.0

### Minor Changes

- Initial alpha release of @tanstack/devtools ([#6](https://github.com/TanStack/devtools/pull/6))
