# @tanstack/devtools-a11y

## 0.5.0

### Minor Changes

- [#796](https://github.com/TanStack/devtools/pull/796) [`9623845`](https://github.com/TanStack/devtools/commit/9623845c725b54d1715f3762a40cbfee496ce3ad) - Add the `@tanstack/devtools-a11y/preact`, `@tanstack/devtools-a11y/vue` and `@tanstack/devtools-a11y/svelte` entries, each with a `/production` version. They export `A11yDevtoolsPanel` and `a11yDevtoolsPlugin` like the React, Solid and Angular entries, and work with `@tanstack/preact-devtools`, `@tanstack/vue-devtools` and `@tanstack/svelte-devtools`. `svelte` is now an optional peer dependency, like `preact` and `vue`.

### Patch Changes

- [#725](https://github.com/TanStack/devtools/pull/725) [`83c8ae8`](https://github.com/TanStack/devtools/commit/83c8ae8fc80090879cd8d4deeebf3cf97bc4cbdf) - Show that an audit failed, and why, instead of "No accessibility issues found!". The panel also no longer reports success when every rule is disabled and nothing was checked.

- [#700](https://github.com/TanStack/devtools/pull/700) [`e33a5ef`](https://github.com/TanStack/devtools/commit/e33a5efc8672004b30a4ea4942698e7c27817dc8) - Clear the page overlays before an audit runs again. The outline classes and rule tooltips of the previous audit were still on the page while axe ran, so running the audit again found fewer issues. They are drawn again when the audit finishes.

- [#705](https://github.com/TanStack/devtools/pull/705) [`bd4b19c`](https://github.com/TanStack/devtools/commit/bd4b19c74c17230c5ca4cd14188463fe90abd421) - Remove the page overlays (highlights and rule tooltips) while the accessibility panel's tab is hidden behind another plugin tab of the same group, draw them again from the last audit when the tab is shown, and do not draw an audit result that arrives while the tab is hidden. This takes effect with a `@tanstack/devtools` version that passes `visible` to plugin `render`.

- [#699](https://github.com/TanStack/devtools/pull/699) [`20f3961`](https://github.com/TanStack/devtools/commit/20f3961f5798303ca2bb07242e6d17b34cf65d59) - Remove the page overlays (highlights and rule tooltips) when the accessibility panel is unmounted or devtools closes, draw them again from the last audit when devtools reopens, and do not draw an audit result that arrives while devtools is closed.

- [#707](https://github.com/TanStack/devtools/pull/707) [`104b44a`](https://github.com/TanStack/devtools/commit/104b44a8f25922336c0f6fa18e9979bcd4499b5d) - Give each loaded config its own `disabledRules` array. The config shared the array of the defaults, so disabling a rule also disabled it in the defaults, and the rule stayed disabled when the panel mounted again with empty storage.

- [#720](https://github.com/TanStack/devtools/pull/720) [`c42474c`](https://github.com/TanStack/devtools/commit/c42474c5a2fc348ee4ee96c5fb41ab1a042da0bd) - Keep auditing the page when a custom rule is disabled. The IDs of the custom rules (`click-handler-on-non-interactive`, `mouse-only-event-handlers` and `static-element-interaction`) were passed to axe-core, which fails on rules it does not know, so every later audit reported no issues. A saved ID of a rule that no longer exists is now ignored too.

- [#721](https://github.com/TanStack/devtools/pull/721) [`d5ebc04`](https://github.com/TanStack/devtools/commit/d5ebc04e9e7b394313dac3839eb2722700968427) - Download the audit result when "Export JSON" or "Export CSV" is clicked, which did nothing before, and escape quotes in the CSV selector column.

- [#803](https://github.com/TanStack/devtools/pull/803) [`579e531`](https://github.com/TanStack/devtools/commit/579e531bda30370ec3eb66693d894fc9c1e34ab6) - Find the click and key handlers of Preact, Vue, Svelte, Solid and Angular. The `click-handler-on-non-interactive` and `static-element-interaction` rules only found those of React, so audits of apps that use the other frameworks can report more issues now.

  The message for elements with a `tabindex` but no key handler now only suggests `onKeyDown`, because `keypress` is deprecated.

- [#706](https://github.com/TanStack/devtools/pull/706) [`1a9bed5`](https://github.com/TanStack/devtools/commit/1a9bed504c817bd76a014f642d2ea19efed181ed) - Keep a selected issue the only highlight when the page overlays are drawn again, such as when devtools reopens, the plugin tab is shown again or overlays are shown again. Before, every issue was drawn while the issue stayed selected in the panel. Running the audit again or hiding overlays now clears the selection.

- [#701](https://github.com/TanStack/devtools/pull/701) [`7e8d581`](https://github.com/TanStack/devtools/commit/7e8d581f3b706c809a2facbccd4bceb6929e73d5) - Recolor the page overlays in place when the devtools theme changes, instead of drawing them again. A redraw queried every issue selector again, so it could highlight an element that replaced an audited one, and it replaced the highlight of a selected issue with all highlights.

- [#802](https://github.com/TanStack/devtools/pull/802) [`e4fcdea`](https://github.com/TanStack/devtools/commit/e4fcdea56b7e1d4f698da34dd8fabcbf41236a98) - Stop the `STRICT_READ_UNTRACKED` warnings that Solid logged in development each time the page overlays were drawn, such as after an audit.

- [#804](https://github.com/TanStack/devtools/pull/804) [`e027bab`](https://github.com/TanStack/devtools/commit/e027babcab0bb4819103ee2aaaefdd6270a9692d) - Recolor the page overlay of a selected issue in place when the devtools theme changes, instead of drawing it again. The redraw queried the issue selectors again, so it could highlight an element that replaced an audited one.

- [#784](https://github.com/TanStack/devtools/pull/784) [`2324924`](https://github.com/TanStack/devtools/commit/23249244a9001e64bde5b9c9f84eac812a1c8348) - Declare `@tanstack/devtools` as a dependency, since the published types import it. Without it, installs that do not hoist packages could not resolve the import, so `TanStackDevtoolsPluginProps` became `any` and the props of plugins, panels and `mount` were not checked.

- [#791](https://github.com/TanStack/devtools/pull/791) [`32be7da`](https://github.com/TanStack/devtools/commit/32be7daa4917861ebad7af82bb70097c5296724c) - Mark the `@types/react` and `@types/react-dom` peer dependencies as optional. Package managers that install peer dependencies automatically, such as pnpm and npm, added them to projects that do not use React or TypeScript. TypeScript projects that use React keep resolving the types from their own `@types/react`.

- Updated dependencies [[`5707900`](https://github.com/TanStack/devtools/commit/5707900bb25d0cef5ba8d3443d1519891f1247e9), [`4b68646`](https://github.com/TanStack/devtools/commit/4b6864620fc1098fc3eb91e15f4f4272843f7d44), [`915b3b8`](https://github.com/TanStack/devtools/commit/915b3b8bd886a3ba47cbd88237f7e224665954ca), [`94b9c99`](https://github.com/TanStack/devtools/commit/94b9c9997d60cee732d0013801d69acd286c3e7c), [`b8557d2`](https://github.com/TanStack/devtools/commit/b8557d28db20b75e48ba0ea44f9385fbbe8397b9), [`371668d`](https://github.com/TanStack/devtools/commit/371668ddfd997d15f9fb7c12dc4ea3333b53d19a), [`2324924`](https://github.com/TanStack/devtools/commit/23249244a9001e64bde5b9c9f84eac812a1c8348), [`644a68b`](https://github.com/TanStack/devtools/commit/644a68bbeeb3ff9483f1b8de2d503e4e5b6b95ba), [`38df2b6`](https://github.com/TanStack/devtools/commit/38df2b6106663b5a41a32e408f56db183e402aab), [`8c25a2f`](https://github.com/TanStack/devtools/commit/8c25a2f2265f9afb06c5ef67254355d9237041a3), [`644a68b`](https://github.com/TanStack/devtools/commit/644a68bbeeb3ff9483f1b8de2d503e4e5b6b95ba), [`e4d3df6`](https://github.com/TanStack/devtools/commit/e4d3df6d6125106f84fb66859dae4dad8b01ef93), [`8a9ec36`](https://github.com/TanStack/devtools/commit/8a9ec3617e3e9769b0200e9d4d09d140cd28a31d), [`72fa7ad`](https://github.com/TanStack/devtools/commit/72fa7ad655856da62bfafd6f1786152ea00e82cf), [`6ec2aca`](https://github.com/TanStack/devtools/commit/6ec2aca2522bdced6c75441f25a3c69b7a653546), [`48b56f7`](https://github.com/TanStack/devtools/commit/48b56f7e9d057b2f6a27ea74bcac12c8ffe49072), [`c1efac9`](https://github.com/TanStack/devtools/commit/c1efac993a837a963be0207a4c720019d0277b41), [`87ec128`](https://github.com/TanStack/devtools/commit/87ec128584d7115dbfd1b7e5c5de4b58de00a0cd), [`88d976c`](https://github.com/TanStack/devtools/commit/88d976cc2fa79c4978729b831ef156d3ac81df80), [`84ec77b`](https://github.com/TanStack/devtools/commit/84ec77b5a9ffcf801db8eb5cc31aa2f00638fab9), [`4f49a63`](https://github.com/TanStack/devtools/commit/4f49a63c6cfecf61079716027aa7880d479bbb04), [`decdbd5`](https://github.com/TanStack/devtools/commit/decdbd50e9b4fc2b614f6feae3e8286ac35a2876), [`75b54f0`](https://github.com/TanStack/devtools/commit/75b54f03b318105e931a869b818718cce1109761), [`6edb192`](https://github.com/TanStack/devtools/commit/6edb192fdef22447d1e5ab4df72e2e6bac2ba0e7), [`cfa04bb`](https://github.com/TanStack/devtools/commit/cfa04bbdbb182f3597c2c14ca068001aaf94e78b), [`32d7200`](https://github.com/TanStack/devtools/commit/32d720057b568319a29bf378f8b26b7242a4cc1d), [`5183eba`](https://github.com/TanStack/devtools/commit/5183ebab30e6f0adb0c56310c31f9836514c6d49), [`d7702f0`](https://github.com/TanStack/devtools/commit/d7702f02a1d015b53caf7bd6bfef760b2085d08e), [`cce142d`](https://github.com/TanStack/devtools/commit/cce142d7d82e278060a92cf29f948b6a57c56bf9), [`09369f2`](https://github.com/TanStack/devtools/commit/09369f26d4a302b26825943faca5009629727693), [`e7a90a9`](https://github.com/TanStack/devtools/commit/e7a90a937109cc68b94147c530b37291604aec1a), [`2d227f2`](https://github.com/TanStack/devtools/commit/2d227f2d25421fff39d29084e68fb1cbf5b3a22c), [`40bc912`](https://github.com/TanStack/devtools/commit/40bc9126399c4623c1597667d36b057f7c3d4430), [`d8f930e`](https://github.com/TanStack/devtools/commit/d8f930ebb653e094641a91cafbcc7517b696162b), [`f816a0d`](https://github.com/TanStack/devtools/commit/f816a0d6886e8abd45e77787b523c20cd286d6fc), [`0820062`](https://github.com/TanStack/devtools/commit/08200620234530f62b380d769a193ecc4b7bd2c2), [`ca45a27`](https://github.com/TanStack/devtools/commit/ca45a27909c35e236f70cbce66b0b1f81b4fc4c3), [`a719d58`](https://github.com/TanStack/devtools/commit/a719d58dd7e42870faf772ee4d1cc64fc81a31bf), [`e22be72`](https://github.com/TanStack/devtools/commit/e22be72ab9dbd5743db9b740438c334c2172550b)]:
  - @tanstack/devtools-utils@0.10.0
  - @tanstack/devtools@0.18.0
  - @tanstack/devtools-ui@0.9.1

## 0.4.1

### Patch Changes

- [#616](https://github.com/TanStack/devtools/pull/616) [`8783d71`](https://github.com/TanStack/devtools/commit/8783d71a14640e304e756c22a4bd0db7551e67d3) - Type the no-op panel and plugin returned by `createAngularPanel` and `createAngularPlugin` with the same render contract as the real ones, so entries that switch between them with `isDevMode()` keep a single type. `TanStackDevtoolsAngularPluginRender` now accepts `null`, as `@tanstack/angular-devtools` does, while the `render` option of `createAngularPlugin` still requires a non-null value, and the panel now returns `TanStackDevtoolsAngularPluginRenderFn`, which can be `null`. The root Angular entry of `@tanstack/devtools-a11y` now has the same types as its `production` entry.

- [#653](https://github.com/TanStack/devtools/pull/653) [`9efa6d5`](https://github.com/TanStack/devtools/commit/9efa6d5913d33710a2c1f1e456fd5cfff200fc41) - Mount the real accessibility core from the `react/production`, `solid/production` and `angular/production` entries. They imported `../../core`, which swaps in the no-op core whenever `NODE_ENV` is not `development`, so the A11y panel rendered empty in production builds.

- Updated dependencies [[`8783d71`](https://github.com/TanStack/devtools/commit/8783d71a14640e304e756c22a4bd0db7551e67d3), [`2e96646`](https://github.com/TanStack/devtools/commit/2e96646f8c56779ae01faf1516c4d65dbdd9bc14), [`00db4b6`](https://github.com/TanStack/devtools/commit/00db4b62380a8776ca2ddcceb5d1c702aeccd23c), [`3c78b96`](https://github.com/TanStack/devtools/commit/3c78b965ce7a6cb6a8719d8998167ccd398651de), [`6d694b4`](https://github.com/TanStack/devtools/commit/6d694b427fa6e20f29a4ccf8cc17547889502d5f)]:
  - @tanstack/devtools-utils@0.9.0

## 0.4.0

### Minor Changes

- [#617](https://github.com/TanStack/devtools/pull/617) [`bba2053`](https://github.com/TanStack/devtools/commit/bba20532e71eff165caef18427404b7af4f60b20) - Rename the Solid panel export from `A11yDevtools` to `A11yDevtoolsPanel`.

  Breaking for `@tanstack/devtools-a11y/solid`: `A11yDevtools` is no longer exported. Import `A11yDevtoolsPanel` instead. The root entry now uses the same name as `@tanstack/devtools-a11y/solid/production` and the React and Angular entries, so switching between the root and production entries no longer breaks the import. `@tanstack/devtools-a11y/solid/production` also now takes the panel from its own production module, like the other frameworks.

### Patch Changes

- Updated dependencies [[`fd69f70`](https://github.com/TanStack/devtools/commit/fd69f706e08e29ee1adc21cab6a79a8f61df359f), [`0091053`](https://github.com/TanStack/devtools/commit/00910536df6f5d1adfc6281db8b354bc5a45043d)]:
  - @tanstack/devtools-ui@0.9.0

## 0.3.0

### Minor Changes

- [#563](https://github.com/TanStack/devtools/pull/563) [`560cbec`](https://github.com/TanStack/devtools/commit/560cbec67149068e08671d89f3626019f255232b) - Move the devtools to Solid 2.
  - `@tanstack/devtools` bundles its own production copy of Solid 2. It works the same in React, Vue, Svelte, Angular, Preact, Solid 1 and Solid 2 apps, and it adds no Solid warnings to the app's console. It no longer installs `solid-js`, `@solidjs/web` or `@tanstack/devtools-ui`.
  - `@tanstack/solid-devtools` works in Solid 1 (`solid-js` 1.9.13 or later) and Solid 2 apps.
  - `@tanstack/devtools-ui`, `@tanstack/devtools-a11y` and `@tanstack/devtools-utils/solid` use Solid 2 (`solid-js` and `@solidjs/web` 2.0.0 or later). In a Solid 1 app built with `vite-plugin-solid`, these versions stop the dev server, because the plugin gives every package the app's copy of `solid-js`. Solid 1 apps stay on `@tanstack/devtools-a11y` 0.2.x and `@tanstack/devtools-utils` 0.7.x.
  - `@tanstack/devtools-ui` and `@tanstack/devtools-a11y` need Node 22.12 or later, the same as Solid 2.
  - Panels built on `@tanstack/devtools-ui` 0.7.x keep working in React and Solid 1 apps. Moving a panel to `@tanstack/devtools-ui` 0.8 means moving it to Solid 2.

### Patch Changes

- Updated dependencies [[`560cbec`](https://github.com/TanStack/devtools/commit/560cbec67149068e08671d89f3626019f255232b), [`e672e44`](https://github.com/TanStack/devtools/commit/e672e444a6cbf3f3e4acce57ad8167b0abcc2a74)]:
  - @tanstack/devtools-ui@0.8.0
  - @tanstack/devtools-utils@0.8.0

## 0.2.3

### Patch Changes

- [#543](https://github.com/TanStack/devtools/pull/543) [`bbe529a`](https://github.com/TanStack/devtools/commit/bbe529ad6420c44cc56f01d14c3d660cd367f037) - Require solid-js 1.9.13 or later. Our compiled output imports `use` from `solid-js/web`, and the server build of solid-js 1.9.12 and earlier does not export it. Before this fix, SSR apps with an older solid-js in their lockfile could not start the dev server.

- [#557](https://github.com/TanStack/devtools/pull/557) [`f4ca00c`](https://github.com/TanStack/devtools/commit/f4ca00c9e856ac954be11bfbcdbc94d33aca7355) - Cap the `solid-js` peer range at `^1`. The previous open-ended `>=` range would accept Solid 2.0.0 once it is released, but these packages are built against Solid 1 and do not work with Solid 2.

- Updated dependencies [[`9c58288`](https://github.com/TanStack/devtools/commit/9c58288d01882cac321ac176b3b664ac94a3ccf8), [`bbe529a`](https://github.com/TanStack/devtools/commit/bbe529ad6420c44cc56f01d14c3d660cd367f037), [`f4ca00c`](https://github.com/TanStack/devtools/commit/f4ca00c9e856ac954be11bfbcdbc94d33aca7355)]:
  - @tanstack/devtools-utils@0.7.2
  - @tanstack/devtools-ui@0.7.2

## 0.2.2

### Patch Changes

- Updated dependencies [[`f1584c7`](https://github.com/TanStack/devtools/commit/f1584c7db4df0a700448b482282fde3138079cc1)]:
  - @tanstack/devtools-utils@0.7.0

## 0.2.1

### Patch Changes

- Updated dependencies [[`cf8e678`](https://github.com/TanStack/devtools/commit/cf8e67875cca6d7e59ebb41db3fdbf98225b0c15)]:
  - @tanstack/devtools-ui@0.7.1

## 0.2.0

### Minor Changes

- [#492](https://github.com/TanStack/devtools/pull/492) [`a46d1f5`](https://github.com/TanStack/devtools/commit/a46d1f59599c679a28208e6bba4b8d913b3ea8d2) - feat: apply TanStack branding and the compact Workbench layout across core, shared UI, and accessibility Devtools

  The Workbench now separates chrome from canvas: the header and the secondary strips paint the brand surface and share one 16px gutter with the content below them. The palm emblem is inline SVG instead of a filtered raster, plugin destinations get a real empty state, and the Marketplace, SEO, and Settings destinations drop their competing accent colours in favour of the semantic theme.

  The secondary strip gets a pull tab on its bottom edge that folds the strip away behind the header, leaving the panel height and the destination content untouched. It only appears on destinations that have a strip.

  The SEO tab's `<head>` watcher no longer reports `<style>` tags. It observes attributes and character data across the whole `<head>` subtree, and a CSS-in-JS library rewrites a `<style>` tag there on every render — so an SEO analysis triggered a re-render, the re-render emitted CSS, and the CSS triggered another analysis. Stylesheets carry no SEO metadata, so they are filtered out.

  Fixes along the way: the resize handle had grown to 24px and sat on top of the header, so a press aimed at a header button started a resize instead of clicking; the Marketplace settings drawer was `position: fixed` and covered the host page instead of the Workbench; the floating trigger lost its brand fill on hover and its transition was overridden away; the "New" ribbon on a plugin card overlapped the card icon; scroll gestures inside the panel chained on to the host page; and the hotkey editor showed each shortcut's description as its heading and never rendered its title.

### Patch Changes

- Updated dependencies [[`a46d1f5`](https://github.com/TanStack/devtools/commit/a46d1f59599c679a28208e6bba4b8d913b3ea8d2)]:
  - @tanstack/devtools-ui@0.7.0

## 0.1.6

### Patch Changes

- [#477](https://github.com/TanStack/devtools/pull/477) [`ea3c674`](https://github.com/TanStack/devtools/commit/ea3c6749b07f4328f1c9cb352c05135aa773a22f) - fix: rename Solid `use*` primitives to `create*` so React Compiler doesn't transform them

  The devtools packages are written in Solid but used React-style naming (`useStyles`, `useTheme`, `useDevtoolsState`, …) for their custom primitives. When an app enables React Compiler, the compiler matches the `use*` naming convention and transforms/optimizes this Solid code as if it were React, breaking the panel (it is Solid JSX, not React).

  All custom Solid primitives in `@tanstack/devtools`, `@tanstack/devtools-ui`, and `@tanstack/devtools-a11y` are renamed from `use*` to `create*`, and Solid's own `useContext` / `@solid-primitives` `useKeyDownList` are imported under non-`use` aliases (`getContext`, `getKeyDownList`).

  Breaking for `@tanstack/devtools-ui`: the exported `useTheme` is renamed to `createTheme`.

- Updated dependencies [[`7114ecd`](https://github.com/TanStack/devtools/commit/7114ecd285d9df776fb63595b82cf979adafd51c), [`ea3c674`](https://github.com/TanStack/devtools/commit/ea3c6749b07f4328f1c9cb352c05135aa773a22f)]:
  - @tanstack/devtools-ui@0.6.0

## 0.1.5

### Patch Changes

- Updated dependencies [[`d7c5a93`](https://github.com/TanStack/devtools/commit/d7c5a93710d61ed31dedccc627b74551ea97da7e)]:
  - @tanstack/devtools-utils@0.6.0

## 0.1.4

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
  - @tanstack/devtools-ui@0.5.3
  - @tanstack/devtools-utils@0.5.1

## 0.1.3

### Patch Changes

- Updated dependencies [[`3ab6a99`](https://github.com/TanStack/devtools/commit/3ab6a998a5c40d05163e4d1a040983a84bfdce02), [`015b733`](https://github.com/TanStack/devtools/commit/015b7336860856daf33c59ce09b7a4585e190afd)]:
  - @tanstack/devtools-utils@0.5.0
  - @tanstack/devtools-ui@0.5.2

## 0.1.2

### Patch Changes

- Extract theme provider and fix pnpm overrides ([#392](https://github.com/TanStack/devtools/pull/392))

## 0.1.1

### Patch Changes

- Adds tanstack Devtool plugin. PR also includes some minor patches ([#326](https://github.com/TanStack/devtools/pull/326))

- Updated dependencies [[`d11aaf9`](https://github.com/TanStack/devtools/commit/d11aaf99faa6f3db538f88e289baef3a7e487bf8), [`7c33985`](https://github.com/TanStack/devtools/commit/7c339855988d03896cb42d00eeb555750a3a1aff), [`40db560`](https://github.com/TanStack/devtools/commit/40db560c00a3c5da9d5f98e138e8f59a2619f6ff)]:
  - @tanstack/devtools-utils@0.4.0
  - @tanstack/devtools-ui@0.5.1
