# @tanstack/devtools-utils

## 0.10.0

### Minor Changes

- [#692](https://github.com/TanStack/devtools/pull/692) [`371668d`](https://github.com/TanStack/devtools/commit/371668ddfd997d15f9fb7c12dc4ea3333b53d19a) - Cores built with `constructCoreClass` now have an `update(props)` method. It passes new props such as `theme` or `devtoolsOpen` to the mounted panel in place, so the panel keeps its state. It returns `false` when the core is not mounted, or its last mount or the panel failed to load.

### Patch Changes

- [#684](https://github.com/TanStack/devtools/pull/684) [`5707900`](https://github.com/TanStack/devtools/commit/5707900bb25d0cef5ba8d3443d1519891f1247e9) - Pass changes of the panel's inputs to the core devtools of `createAngularPanel`. The core only received the inputs the panel had when it was first rendered, so a change of the devtools theme or open state never reached it. Now, when an input gets a new value, the core gets the new inputs; new inputs with the same values leave the mounted core as it is. A lazily loaded core is mounted with the inputs the panel has when it resolves, and is no longer mounted when the panel is destroyed before it resolves.

- [#694](https://github.com/TanStack/devtools/pull/694) [`4b68646`](https://github.com/TanStack/devtools/commit/4b6864620fc1098fc3eb91e15f4f4272843f7d44) - Pass new inputs to the core devtools of `createAngularPanel` in place with the core's `update`, so the core keeps its state, such as the result of an audit, when the devtools theme or open state changes. Only a core without `update`, or one whose `update` returns `false`, is unmounted and a new one is mounted with the new inputs.

- [#686](https://github.com/TanStack/devtools/pull/686) [`75b54f0`](https://github.com/TanStack/devtools/commit/75b54f03b318105e931a869b818718cce1109761) - `createPreactPanel` no longer does anything to the core devtools when it re-renders with a new props object holding the same values. Only a changed prop value, such as `theme`, is passed on to the core.

- [#696](https://github.com/TanStack/devtools/pull/696) [`6edb192`](https://github.com/TanStack/devtools/commit/6edb192fdef22447d1e5ab4df72e2e6bac2ba0e7) - `createPreactPanel` now passes changed prop values, such as `theme`, to the mounted core with `update(props)` instead of re-mounting it, so the panel keeps its state. It still mounts a new core when the core has no `update` or `update` returns `false`.

- [#685](https://github.com/TanStack/devtools/pull/685) [`cfa04bb`](https://github.com/TanStack/devtools/commit/cfa04bbdbb182f3597c2c14ca068001aaf94e78b) - `createReactPanel` no longer touches the core devtools when a re-render passes a new props object with the same values. Only a change of a panel prop value reaches the core.

- [#697](https://github.com/TanStack/devtools/pull/697) [`32d7200`](https://github.com/TanStack/devtools/commit/32d720057b568319a29bf378f8b26b7242a4cc1d) - Update the core of `createReactPanel` in place when a prop value such as the devtools theme or open state changes. The core was unmounted and mounted again, so the panel lost its state, such as the result of an a11y audit. The new props are now passed to `core.update(props)`. A core without `update`, or one whose `update` returns `false`, is still unmounted and mounted again with the new props.

- [#662](https://github.com/TanStack/devtools/pull/662) [`d7702f0`](https://github.com/TanStack/devtools/commit/d7702f02a1d015b53caf7bd6bfef760b2085d08e) - Type the no-op plugin returned by `createSveltePlugin` the same as the real plugin, with `component: Component<TComponentProps>`, so entries that switch between them in development and production keep a single type.

- [#683](https://github.com/TanStack/devtools/pull/683) [`cce142d`](https://github.com/TanStack/devtools/commit/cce142d7d82e278060a92cf29f948b6a57c56bf9) - `createSveltePanel` now passes changes of panel props such as `theme` and `devtoolsOpen` to the core devtools, which only received the props of its first render. Re-renders that pass the same values do nothing. A core without `update()`, or one whose `update()` returns `false`, is unmounted and mounted again with the new props.

- [#695](https://github.com/TanStack/devtools/pull/695) [`09369f2`](https://github.com/TanStack/devtools/commit/09369f26d4a302b26825943faca5009629727693) - `createSveltePanel` passes changed props to the core's `update()` method in place instead of mounting a new core, so its panel keeps its state, such as the result of an a11y audit.

- [#663](https://github.com/TanStack/devtools/pull/663) [`40bc912`](https://github.com/TanStack/devtools/commit/40bc9126399c4623c1597667d36b057f7c3d4430) - Type the no-op plugin returned by `createVuePlugin` the same as the real plugin, so entries that switch between them keep a single type that `@tanstack/vue-devtools` accepts. The no-op plugin now renders a component that renders nothing instead of `Fragment`, which is not a Vue `Component`, and the `component` of both plugins is now typed as `Component` instead of the given component type.

- [#688](https://github.com/TanStack/devtools/pull/688) [`f816a0d`](https://github.com/TanStack/devtools/commit/f816a0d6886e8abd45e77787b523c20cd286d6fc) - Pass later changes to a value in `devtoolsProps` of `createVuePanel`, such as `theme` and `devtoolsOpen`, to the core devtools like in the React and Preact adapters. The core was mounted once and kept its first props. A new `devtoolsProps` object with the same values leaves the core as it is.

- [#681](https://github.com/TanStack/devtools/pull/681) [`0820062`](https://github.com/TanStack/devtools/commit/08200620234530f62b380d769a193ecc4b7bd2c2) - Mount the core devtools of `createVuePanel` with its `devtoolsProps`, the props `@tanstack/vue-devtools` passes, so `theme` and `devtoolsOpen` reach `mount` like in the other adapters. It was mounted with a `props` prop that nothing passes, so it always received `undefined`. The `props` prop is removed, and the returned components no longer declare a `theme` prop that was never read.

- [#698](https://github.com/TanStack/devtools/pull/698) [`ca45a27`](https://github.com/TanStack/devtools/commit/ca45a27909c35e236f70cbce66b0b1f81b4fc4c3) - Pass new `devtoolsProps` values to the core devtools of `createVuePanel` with its `update()` method instead of re-mounting it, so the panel keeps its state, such as an audit result, when `theme` or `devtoolsOpen` changes. It still re-mounts the core when the core has no `update()`, `update()` returns `false`, or the last mount failed.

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
