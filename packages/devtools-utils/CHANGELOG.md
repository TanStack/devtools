# @tanstack/devtools-utils

## 0.9.1

### Patch Changes

- [#662](https://github.com/TanStack/devtools/pull/662) [`d7702f0`](https://github.com/TanStack/devtools/commit/d7702f02a1d015b53caf7bd6bfef760b2085d08e) - Type the no-op plugin returned by `createSveltePlugin` the same as the real plugin, with `component: Component<TComponentProps>`, so entries that switch between them in development and production keep a single type.

- [#663](https://github.com/TanStack/devtools/pull/663) [`40bc912`](https://github.com/TanStack/devtools/commit/40bc9126399c4623c1597667d36b057f7c3d4430) - Type the no-op plugin returned by `createVuePlugin` the same as the real plugin, so entries that switch between them keep a single type that `@tanstack/vue-devtools` accepts. The no-op plugin now renders a component that renders nothing instead of `Fragment`, which is not a Vue `Component`, and the `component` of both plugins is now typed as `Component` instead of the given component type.

## 0.9.0

### Minor Changes

- [#614](https://github.com/TanStack/devtools/pull/614) [`6d694b4`](https://github.com/TanStack/devtools/commit/6d694b427fa6e20f29a4ccf8cc17547889502d5f) - Accept Vue components created with `defineComponent` in `createVuePlugin` and infer the props callers must supply. Callers can omit props with defaults and props supplied by the devtools. Existing calls with an explicit props type still work.

### Patch Changes

- [#616](https://github.com/TanStack/devtools/pull/616) [`8783d71`](https://github.com/TanStack/devtools/commit/8783d71a14640e304e756c22a4bd0db7551e67d3) - Type the no-op panel and plugin returned by `createAngularPanel` and `createAngularPlugin` with the same render contract as the real ones, so entries that switch between them with `isDevMode()` keep a single type. `TanStackDevtoolsAngularPluginRender` now accepts `null`, as `@tanstack/angular-devtools` does, while the `render` option of `createAngularPlugin` still requires a non-null value, and the panel now returns `TanStackDevtoolsAngularPluginRenderFn`, which can be `null`. The root Angular entry of `@tanstack/devtools-a11y` now has the same types as its `production` entry.

- [#644](https://github.com/TanStack/devtools/pull/644) [`2e96646`](https://github.com/TanStack/devtools/commit/2e96646f8c56779ae01faf1516c4d65dbdd9bc14) - Unmount the core devtools when a Vue panel created with `createVuePanel` unmounts. Vue clears the panel's template ref before `onUnmounted` runs, so the ref check always failed and `unmount` was never called. The panel now tracks the mounted instance instead.

- [#336](https://github.com/TanStack/devtools/pull/336) [`00db4b6`](https://github.com/TanStack/devtools/commit/00db4b62380a8776ca2ddcceb5d1c702aeccd23c) - Render Solid panels directly in their mount element so their contents can fill the available height.

- [#533](https://github.com/TanStack/devtools/pull/533) [`3c78b96`](https://github.com/TanStack/devtools/commit/3c78b965ce7a6cb6a8719d8998167ccd398651de) - Unmount the devtools core when React detaches the panel ref before effect cleanup. Allow cleanup after a failed Solid core mount.

## 0.8.0

### Minor Changes

- [#563](https://github.com/TanStack/devtools/pull/563) [`560cbec`](https://github.com/TanStack/devtools/commit/560cbec67149068e08671d89f3626019f255232b) - Move the devtools to Solid 2.
  - `@tanstack/devtools` bundles its own production copy of Solid 2. It works the same in React, Vue, Svelte, Angular, Preact, Solid 1 and Solid 2 apps, and it adds no Solid warnings to the app's console. It no longer installs `solid-js`, `@solidjs/web` or `@tanstack/devtools-ui`.
  - `@tanstack/solid-devtools` works in Solid 1 (`solid-js` 1.9.13 or later) and Solid 2 apps.
  - `@tanstack/devtools-ui`, `@tanstack/devtools-a11y` and `@tanstack/devtools-utils/solid` use Solid 2 (`solid-js` and `@solidjs/web` 2.0.0 or later). In a Solid 1 app built with `vite-plugin-solid`, these versions stop the dev server, because the plugin gives every package the app's copy of `solid-js`. Solid 1 apps stay on `@tanstack/devtools-a11y` 0.2.x and `@tanstack/devtools-utils` 0.7.x.
  - `@tanstack/devtools-ui` and `@tanstack/devtools-a11y` need Node 22.12 or later, the same as Solid 2.
  - Panels built on `@tanstack/devtools-ui` 0.7.x keep working in React and Solid 1 apps. Moving a panel to `@tanstack/devtools-ui` 0.8 means moving it to Solid 2.

## 0.7.2

### Patch Changes

- [#542](https://github.com/TanStack/devtools/pull/542) [`9c58288`](https://github.com/TanStack/devtools/commit/9c58288d01882cac321ac176b3b664ac94a3ccf8) - Remove the `intent` bin from the published packages. It took over `node_modules/.bin/intent` from `@tanstack/intent` and imported the removed `@tanstack/intent/intent-library` subpath. The packages now have the `tanstack-intent` keyword, which current `@tanstack/intent` uses to find their skills.

- [#543](https://github.com/TanStack/devtools/pull/543) [`bbe529a`](https://github.com/TanStack/devtools/commit/bbe529ad6420c44cc56f01d14c3d660cd367f037) - Require solid-js 1.9.13 or later. Our compiled output imports `use` from `solid-js/web`, and the server build of solid-js 1.9.12 and earlier does not export it. Before this fix, SSR apps with an older solid-js in their lockfile could not start the dev server.

- [#557](https://github.com/TanStack/devtools/pull/557) [`f4ca00c`](https://github.com/TanStack/devtools/commit/f4ca00c9e856ac954be11bfbcdbc94d33aca7355) - Cap the `solid-js` peer range at `^1`. The previous open-ended `>=` range would accept Solid 2.0.0 once it is released, but these packages are built against Solid 1 and do not work with Solid 2.

## 0.7.1

### Patch Changes

- [#551](https://github.com/TanStack/devtools/pull/551) [`e122872`](https://github.com/TanStack/devtools/commit/e1228726f96f1210fed434b1c9976f165ec8c046) - Unmount the devtools core when a Preact panel unmounts on Preact 11. Preact 11 clears refs before effect cleanups run, so the panel skipped `unmount()`.

## 0.7.0

### Minor Changes

- [#504](https://github.com/TanStack/devtools/pull/504) [`f1584c7`](https://github.com/TanStack/devtools/commit/f1584c7db4df0a700448b482282fde3138079cc1) - Align Svelte panel construction and plugin metadata with the other framework factories, use compiled Svelte components to own panel and no-op lifecycles, forward shared plugin props through the Svelte adapter, and update mounted component props without resetting their state.

## 0.6.0

### Minor Changes

- [#366](https://github.com/TanStack/devtools/pull/366) [`d7c5a93`](https://github.com/TanStack/devtools/commit/d7c5a93710d61ed31dedccc627b74551ea97da7e) - feat: add Svelte 5 adapter and devtools-utils Svelte factories

## 0.5.1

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

## 0.5.0

### Minor Changes

- Adds Angular adapter and utility functions ([#431](https://github.com/TanStack/devtools/pull/431))

## 0.4.0

### Minor Changes

- Extract devtools-ui from devtools-utils to avoid theme miss-match ([#386](https://github.com/TanStack/devtools/pull/386))

- Change the way props are passed to the plugins ([#319](https://github.com/TanStack/devtools/pull/319))

## 0.3.4

### Patch Changes

- Include skills/ directory in npm publish so `npx @tanstack/intent install` can discover them ([#379](https://github.com/TanStack/devtools/pull/379))

## 0.3.3

### Patch Changes

- Add @tanstack/intent agent skills for AI coding agents ([#377](https://github.com/TanStack/devtools/pull/377))

## 0.3.2

### Patch Changes

- Fix issues with bundling solid ([#367](https://github.com/TanStack/devtools/pull/367))

## 0.3.1

### Patch Changes

- Updated dependencies [[`b3e375f`](https://github.com/TanStack/devtools/commit/b3e375f1b09f69f36bd7b8e6f10197af1aa7fd2a), [`a629bc3`](https://github.com/TanStack/devtools/commit/a629bc3927ddb035a5c5f1104a975e1d8ddeaaf9)]:
  - @tanstack/devtools-ui@0.5.0

## 0.3.0

### Minor Changes

- add /vue export ([#316](https://github.com/TanStack/devtools/pull/316))

## 0.2.4

### Patch Changes

- fix double mounting of panels ([#310](https://github.com/TanStack/devtools/pull/310))

## 0.2.3

### Patch Changes

- fix: panel issue fix ([#308](https://github.com/TanStack/devtools/pull/308))

- revert panel generation ([#308](https://github.com/TanStack/devtools/pull/308))

## 0.2.2

### Patch Changes

- revert panel generation ([#306](https://github.com/TanStack/devtools/pull/306))

## 0.2.1

### Patch Changes

- fix issue with unmounting of devtools ([#305](https://github.com/TanStack/devtools/pull/305))

## 0.2.0

### Minor Changes

- fix issues with apps dying if the server port is not available for the event bus ([#297](https://github.com/TanStack/devtools/pull/297))

## 0.1.0

### Minor Changes

- feat: add preact adapter for devtools. Add preact to devtool-utils ([#283](https://github.com/TanStack/devtools/pull/283))

## 0.0.9

### Patch Changes

- Lower peer dep range to support React 17 ([#278](https://github.com/TanStack/devtools/pull/278))

## 0.0.8

### Patch Changes

- add vue utils ([#274](https://github.com/TanStack/devtools/pull/274))

## 0.0.7

### Patch Changes

- fix issue with client connectivity by not calling the connect method multiple times ([#261](https://github.com/TanStack/devtools/pull/261))

## 0.0.6

### Patch Changes

- fix config issue ([#259](https://github.com/TanStack/devtools/pull/259))

## 0.0.5

### Patch Changes

- extend the plugins to accept config ([#245](https://github.com/TanStack/devtools/pull/245))

## 0.0.4

### Patch Changes

- Updated dependencies [[`d409810`](https://github.com/TanStack/devtools/commit/d40981035da7f7be1dceef3770aafad243921b46)]:
  - @tanstack/devtools-ui@0.4.0

## 0.0.3

### Patch Changes

- fix issues with mounting ([#171](https://github.com/TanStack/devtools/pull/171))

## 0.0.2

### Patch Changes

- fix issue with solid bundling ([#169](https://github.com/TanStack/devtools/pull/169))

## 0.0.1

### Patch Changes

- initial release of utils ([#166](https://github.com/TanStack/devtools/pull/166))
