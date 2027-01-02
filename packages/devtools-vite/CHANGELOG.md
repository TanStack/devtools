# @tanstack/devtools-event-client

## 0.8.9

### Patch Changes

- [#747](https://github.com/TanStack/devtools/pull/747) [`cdfda81`](https://github.com/TanStack/devtools/commit/cdfda818268a4ddf871ac7fb3f2aaa0c6b62e346) - Pipe console logs between the browser and the terminal in every app, whichever framework it uses. Before, this only worked in React, Solid and TanStack Start apps.

- [#743](https://github.com/TanStack/devtools/pull/743) [`897820c`](https://github.com/TanStack/devtools/commit/897820c4b2ac9d0d5b6acb3c367f1be04655a5e8) - Show server logs in the browser console when the dev server uses HTTPS, by sending them to a local HTTP server instead of one whose certificate the server runtime may not trust.

- [#742](https://github.com/TanStack/devtools/pull/742) [`6dce930`](https://github.com/TanStack/devtools/commit/6dce93067a261ab534732c435d008b3269a7b592) - Remove the package management listeners when the dev server closes, so that after a restart a request from the marketplace, such as installing a package, runs only once.

- [#730](https://github.com/TanStack/devtools/pull/730) [`69360a1`](https://github.com/TanStack/devtools/commit/69360a1d586dff330f6b083f1e3da036d79cb5cb) - Keep the Vite dev server running when the browser posts an event with `server.https` enabled, and stop Vite from writing its own response into the server-sent events of the event bus.

- [#744](https://github.com/TanStack/devtools/pull/744) [`b97a112`](https://github.com/TanStack/devtools/commit/b97a1124539bf8d81e9fcc02bcbcb140e1b06386) - Refuse event bus requests from other websites over WebSocket, server-sent events and POST. Localhost, IP addresses of the machine, the configured `host`, hosts listed in the `allowedHosts` of the dev server, the host of `client.webSocketURL` in Rspack, and origins listed in Vite's `server.cors.origin` are allowed, as are clients without an `Origin` header. Add other pages with the new `allowedHosts` and `allowedOrigins` options of `eventBusConfig`. Allowed pages can now also send events when they fall back to server-sent events.

- [#734](https://github.com/TanStack/devtools/pull/734) [`e6f39c3`](https://github.com/TanStack/devtools/commit/e6f39c32e45f2cb468417feb0c8802b535fe15de) - Report why the event bus could not start instead of failing silently. `ServerEventBus.start()` now rejects when the server cannot listen, for example on an unknown host or a port that needs more permissions, and a later `start()` tries again. It also rejects when `stop()` is called before the server listens. The Vite dev server, which used to hang in that case, logs the error and starts without the event bus. The Rspack plugin logs the error too.

  If you call `ServerEventBus.start()` yourself, handle the rejection, for example with `.catch()`. Node.js ends the process on an unhandled one, while the promise used to stay pending.

- [#736](https://github.com/TanStack/devtools/pull/736) [`6e7fef0`](https://github.com/TanStack/devtools/commit/6e7fef01c09eeeef64bcbe0dd12418c4292303d5) - Open the file from the "Go to Source" links in console logs when the dev server uses HTTPS, by using its protocol instead of always `http`.

- [#753](https://github.com/TanStack/devtools/pull/753) [`da3f4dc`](https://github.com/TanStack/devtools/commit/da3f4dc5cefe8dea5fc9683ac785d8c398aed2e4) - Keep the devtools in development builds, such as a service worker that the dev server builds to render pages. They were missing in its HTML, so React reported a hydration error for every page. `vite build` still removes them in every mode, unless you run it with `NODE_ENV=development` in your shell and a mode other than `production`.

- [#739](https://github.com/TanStack/devtools/pull/739) [`72fa7ad`](https://github.com/TanStack/devtools/commit/72fa7ad655856da62bfafd6f1786152ea00e82cf) - Import marketplace plugins by names that their packages export. Installing the Accessibility, Form or Inertia devtools added an import that does not exist, which broke the app. A registry entry can now set `pluginImport.subpath`, for plugins like `@tanstack/devtools-a11y/react` that are not exported from the package itself. The Accessibility devtools are only added with the correct import if you update your devtools adapter (for example `@tanstack/react-devtools`) together with `@tanstack/devtools-vite` or `@tanstack/devtools-rspack`. Prefetch Heatmap is no longer added to the devtools after it is installed, because it cannot be used as a plugin.

  Plugins that the marketplace cannot add on its own, such as the Query, Router and Pacer devtools, now show a disabled "Add Manually" button once installed, instead of an "Add to Devtools" button that always failed. Bumping the version of a package they require no longer shows an error after it worked.

- [#746](https://github.com/TanStack/devtools/pull/746) [`49b9a7d`](https://github.com/TanStack/devtools/commit/49b9a7d8be509cf26cb4c4e04f93eda220408e08) - Refuse requests from other websites to the dev server endpoints that open source files and pipe console logs, with the same `allowedHosts` and `allowedOrigins` as the event bus. "Go to Source" links in the browser console ask before they open the file if the app is not open on `localhost`. Export `checkAccess` from `@tanstack/devtools-event-bus/server`.

- [#745](https://github.com/TanStack/devtools/pull/745) [`9702c26`](https://github.com/TanStack/devtools/commit/9702c26b471430bdaa2bc424f4ad4341ce16480d) - Read the event bus port, host and protocol from a virtual module instead of writing them into pre-bundled dependencies, so the browser no longer connects to an old port from its cache after a dev server restart.

- [#726](https://github.com/TanStack/devtools/pull/726) [`f42cf91`](https://github.com/TanStack/devtools/commit/f42cf91b5bd79ccb93322f0b4db9dd77cd76f688) - Inject the event bus port, host and protocol into dependencies pre-bundled into a custom `cacheDir`, so the browser connects to the right port when the default one is taken or another one is configured.

- [#729](https://github.com/TanStack/devtools/pull/729) [`ba38c1d`](https://github.com/TanStack/devtools/commit/ba38c1d53ba171bad807cc06975537db8524f1d1) - Connect the browser to the event bus when `server.https` is enabled by injecting the port Vite listens on instead of 4206, and use `http` in middleware mode, where the bus runs on its own HTTP server.

- [#735](https://github.com/TanStack/devtools/pull/735) [`e653637`](https://github.com/TanStack/devtools/commit/e653637295ad690285f5f9af158e45205da01c33) - Remove the event listeners that forward devtools events to isolated server runtimes when the dev server closes in middleware mode, so they no longer pile up on every restart.

- [#738](https://github.com/TanStack/devtools/pull/738) [`d6dd8d2`](https://github.com/TanStack/devtools/commit/d6dd8d2a29ca9eb483d457d65b8db1990d8da8a4) - Send the current `package.json` and outdated dependencies when the marketplace opens, instead of those from when the dev server started. A package installed from the marketplace was shown as available again after a page reload, until the dev server restarted.

- Updated dependencies [[`cdfda81`](https://github.com/TanStack/devtools/commit/cdfda818268a4ddf871ac7fb3f2aaa0c6b62e346), [`897820c`](https://github.com/TanStack/devtools/commit/897820c4b2ac9d0d5b6acb3c367f1be04655a5e8), [`69360a1`](https://github.com/TanStack/devtools/commit/69360a1d586dff330f6b083f1e3da036d79cb5cb), [`e405fe6`](https://github.com/TanStack/devtools/commit/e405fe6560dbae8e6c13366ff5ac572687f28a4f), [`b97a112`](https://github.com/TanStack/devtools/commit/b97a1124539bf8d81e9fcc02bcbcb140e1b06386), [`117e84a`](https://github.com/TanStack/devtools/commit/117e84a112cbb2e84c000e21fe1be60bc70b00e2), [`bf3119e`](https://github.com/TanStack/devtools/commit/bf3119e4c8ee4c8abbe46d79da5c15843a517def), [`e6f39c3`](https://github.com/TanStack/devtools/commit/e6f39c32e45f2cb468417feb0c8802b535fe15de), [`6e7fef0`](https://github.com/TanStack/devtools/commit/6e7fef01c09eeeef64bcbe0dd12418c4292303d5), [`de9f33e`](https://github.com/TanStack/devtools/commit/de9f33e334aa55b28c546e3e25e4d66641fc9c20), [`72fa7ad`](https://github.com/TanStack/devtools/commit/72fa7ad655856da62bfafd6f1786152ea00e82cf), [`6b25894`](https://github.com/TanStack/devtools/commit/6b258947abafb18cf8eb677cfa43c2e950ca8bf5), [`3dc7fa3`](https://github.com/TanStack/devtools/commit/3dc7fa3048b4cc9e0370cc8637bc91b712b243f8), [`49b9a7d`](https://github.com/TanStack/devtools/commit/49b9a7d8be509cf26cb4c4e04f93eda220408e08), [`a7e90d9`](https://github.com/TanStack/devtools/commit/a7e90d9e1f97e7f849cde1b41dc2567aa38ec262), [`5df91db`](https://github.com/TanStack/devtools/commit/5df91dbf4e200b36d7efe31346b7dbdd72cc98f2)]:
  - @tanstack/devtools-bundler-core@0.1.6
  - @tanstack/devtools-event-bus@0.5.0
  - @tanstack/devtools-client@0.0.9

## 0.8.8

### Patch Changes

- [#554](https://github.com/TanStack/devtools/pull/554) [`505c3e2`](https://github.com/TanStack/devtools/commit/505c3e2568bddbec8438982ad5c643f1956a16b9) - Give every transform hook a `filter`, so Vite and Rolldown skip the modules its handler would ignore instead of calling it on every module. Source injection no longer parses `.ts`, `.mts` and `.cts` files, which cannot contain JSX, and the devtools setup file is no longer looked for in `node_modules`.

- [#479](https://github.com/TanStack/devtools/pull/479) [`50e2e39`](https://github.com/TanStack/devtools/commit/50e2e39bebe1a4150d00962e5b366b3b19c6506b) - Preserve printf-style server log formatting when piping logs into the browser console.

- Updated dependencies [[`50e2e39`](https://github.com/TanStack/devtools/commit/50e2e39bebe1a4150d00962e5b366b3b19c6506b), [`910316c`](https://github.com/TanStack/devtools/commit/910316c878fea5ab6a75141119eaadfdbc2b9038)]:
  - @tanstack/devtools-bundler-core@0.1.5

## 0.8.7

### Patch Changes

- [#563](https://github.com/TanStack/devtools/pull/563) [`560cbec`](https://github.com/TanStack/devtools/commit/560cbec67149068e08671d89f3626019f255232b) - Detect Solid 2 entry files, which render from `@solidjs/web`, when injecting console piping.

## 0.8.6

### Patch Changes

- [#539](https://github.com/TanStack/devtools/pull/539) [`ed8b314`](https://github.com/TanStack/devtools/commit/ed8b314173bf2d5550e75c27dbe435e18dc49805) - Source injection no longer stops after the dev server parses a regex literal. Before this fix, a regex literal cached `value` as a child key of `Literal` nodes. Every later file with a string literal then threw during the walk and got zero `data-tsd-source` attributes.

- [#540](https://github.com/TanStack/devtools/pull/540) [`012421f`](https://github.com/TanStack/devtools/commit/012421fcc31b6d4284fdc6083af2b773246469be) - Stop the console pipe feedback loop with Vite 8 `server.forwardConsole`. The server side of the pipe no longer sends browser logs that Vite printed in the terminal back to the browser.

- [#548](https://github.com/TanStack/devtools/pull/548) [`40f32e4`](https://github.com/TanStack/devtools/commit/40f32e4cda7bc4858f8a1fced7fef77fe87ea50b) - Run source injection before the transforms of other plugins (unless they also use `order: 'pre'`), also when `devtools()` is not first in the plugins array. Before this fix, a framework plugin that changed the code of only one environment shifted the line numbers, so `data-tsd-source` differed between SSR and client and caused hydration warnings.

- [#541](https://github.com/TanStack/devtools/pull/541) [`df1464c`](https://github.com/TanStack/devtools/commit/df1464cdca80efa98b98930790046828255624ef) - Fix "Go to Source" for files outside the current working directory, for example a package in a monorepo or Vite run from another directory. The editor got a path with the working directory added twice. Also answer a missing or malformed `source` with `400` instead of leaving the request pending.

- [#542](https://github.com/TanStack/devtools/pull/542) [`9c58288`](https://github.com/TanStack/devtools/commit/9c58288d01882cac321ac176b3b664ac94a3ccf8) - Remove the `intent` bin from the published packages. It took over `node_modules/.bin/intent` from `@tanstack/intent` and imported the removed `@tanstack/intent/intent-library` subpath. The packages now have the `tanstack-intent` keyword, which current `@tanstack/intent` uses to find their skills.

- [#545](https://github.com/TanStack/devtools/pull/545) [`d018c4c`](https://github.com/TanStack/devtools/commit/d018c4c99f3df90be0da57634f8bd883aa8efaa7) - Reject event bus requests to install a package when the name is not a valid npm package name. On macOS and Linux, run the package manager without a shell. Also reject a plugin import name that is not a JavaScript identifier, because it is written into your source file as code.

- [#538](https://github.com/TanStack/devtools/pull/538) [`7cb0a8d`](https://github.com/TanStack/devtools/commit/7cb0a8d4ceeb314c4a6e5cb9bd7b3162ba7bfcf5) - Inject the event bus port, host, and protocol into Vite pre-bundled dependency chunks too. Before this fix, a client installed from npm kept the default port 4206 and could not connect when the server bus used another port.

- Updated dependencies [[`ed8b314`](https://github.com/TanStack/devtools/commit/ed8b314173bf2d5550e75c27dbe435e18dc49805), [`012421f`](https://github.com/TanStack/devtools/commit/012421fcc31b6d4284fdc6083af2b773246469be), [`df1464c`](https://github.com/TanStack/devtools/commit/df1464cdca80efa98b98930790046828255624ef), [`d018c4c`](https://github.com/TanStack/devtools/commit/d018c4c99f3df90be0da57634f8bd883aa8efaa7)]:
  - @tanstack/devtools-bundler-core@0.1.4

## 0.8.5

### Patch Changes

- Updated dependencies [[`d337857`](https://github.com/TanStack/devtools/commit/d3378571fa56c8ab7a119c809a28d9a31adf9d81)]:
  - @tanstack/devtools-bundler-core@0.1.3

## 0.8.4

### Patch Changes

- Updated dependencies [[`2df2e04`](https://github.com/TanStack/devtools/commit/2df2e04080cb5f8a46d11c0466ec4fc763095bc2)]:
  - @tanstack/devtools-event-bus@0.4.3
  - @tanstack/devtools-bundler-core@0.1.2

## 0.8.3

### Patch Changes

- Updated dependencies [[`f4c35d2`](https://github.com/TanStack/devtools/commit/f4c35d29be14c88ff741a7104bf57900fae2299d)]:
  - @tanstack/devtools-bundler-core@0.1.1

## 0.8.2

### Patch Changes

- [#484](https://github.com/TanStack/devtools/pull/484) [`d6e9022`](https://github.com/TanStack/devtools/commit/d6e9022a8b59e86c377767d2f518f570d1d74e1b) - Internal refactor: consume `@tanstack/devtools-bundler-core` for shared logic. No public API or behavior change.

- Updated dependencies [[`d6e9022`](https://github.com/TanStack/devtools/commit/d6e9022a8b59e86c377767d2f518f570d1d74e1b), [`d6e9022`](https://github.com/TanStack/devtools/commit/d6e9022a8b59e86c377767d2f518f570d1d74e1b)]:
  - @tanstack/devtools-bundler-core@0.1.0

## 0.8.1

### Patch Changes

- Updated dependencies []:
  - @tanstack/devtools-client@0.0.8

## 0.8.0

### Minor Changes

- [#384](https://github.com/TanStack/devtools/pull/384) [`958c683`](https://github.com/TanStack/devtools/commit/958c6836b88f87d449c71b7b47ca77fe72ae5a08) - feat: deliver devtools events from isolated server runtimes over Vite's native HotChannel

  Server code running in an isolated runtime (Nitro v3 worker thread, Cloudflare `workerd`, or any separate thread/process) does not share `globalThis.__TANSTACK_EVENT_TARGET__` with the Vite dev process, so devtools events emitted on the server never reached the panel.

  The Vite plugin now bridges those events over the framework's existing `import.meta.hot` HotChannel — the same connection the runtime already uses for HMR. It injects a tiny, dev-only bridge into the event client when it runs in a non-client environment and wires each server environment's hot channel to the in-process `ServerEventBus`. No new WebSocket, no fetch, no reconnect logic, and no new runtime dependencies; the bridge is fully tree-shaken in production.

## 0.7.2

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

- [#449](https://github.com/TanStack/devtools/pull/449) [`2a2f9eb`](https://github.com/TanStack/devtools/commit/2a2f9eb5b88cfebe8ee595d7c30d6b1ecccbc5c2) - Fix invalid syntax generated when removing parenthesized devtools JSX expressions.

- Updated dependencies [[`73983a7`](https://github.com/TanStack/devtools/commit/73983a7d7e8eaa8800322f476130df3ed4329685)]:
  - @tanstack/devtools-client@0.0.7
  - @tanstack/devtools-event-bus@0.4.2

## 0.7.1

### Patch Changes

- [#450](https://github.com/TanStack/devtools/pull/450) [`cf89dcd`](https://github.com/TanStack/devtools/commit/cf89dcd9e0906d89c1b40bd2ddb83d5cd3499514) - fix go to source file whose path contains $ symbol

## 0.7.0

### Minor Changes

- migrate from Babel to oxc-parser + MagicString ([#397](https://github.com/TanStack/devtools/pull/397))

## 0.6.1

### Patch Changes

- Fix unnecessary condition ESLint error in console pipe log method lookup. ([#432](https://github.com/TanStack/devtools/pull/432))

- Avoid piping raw DOM nodes through the console proxy. ([#424](https://github.com/TanStack/devtools/pull/424))

- Fix console pipe feedback loop and solid-js duplication with Vite 8 ([#412](https://github.com/TanStack/devtools/pull/412))

## 0.6.0

### Minor Changes

- Bumps vite versions to include v8 ([#388](https://github.com/TanStack/devtools/pull/388))

## 0.5.5

### Patch Changes

- Include skills/ directory in npm publish so `npx @tanstack/intent install` can discover them ([#379](https://github.com/TanStack/devtools/pull/379))

## 0.5.4

### Patch Changes

- Add @tanstack/intent agent skills for AI coding agents ([#377](https://github.com/TanStack/devtools/pull/377))

## 0.5.3

### Patch Changes

- Updated dependencies [[`cf23787`](https://github.com/TanStack/devtools/commit/cf23787b9669e8999c5b2916a24c4d86231034b3)]:
  - @tanstack/devtools-client@0.0.6

## 0.5.2

### Patch Changes

- fix an issue with dist and build matching ([#354](https://github.com/TanStack/devtools/pull/354))

## 0.5.1

### Patch Changes

- fix issues with https servers and console piping ([#343](https://github.com/TanStack/devtools/pull/343))

- Updated dependencies [[`da41a59`](https://github.com/TanStack/devtools/commit/da41a598a94fbab0b4d4515345059c5ed62ae6fd)]:
  - @tanstack/devtools-event-bus@0.4.1

## 0.5.0

### Minor Changes

- Console piping functionality ([#337](https://github.com/TanStack/devtools/pull/337))

## 0.4.1

### Patch Changes

- Added css format specifier support to enhancedLogs ([#300](https://github.com/TanStack/devtools/pull/300))

## 0.4.0

### Minor Changes

- fix issues with apps dying if the server port is not available for the event bus ([#297](https://github.com/TanStack/devtools/pull/297))

### Patch Changes

- Updated dependencies [[`bf1d590`](https://github.com/TanStack/devtools/commit/bf1d590c34d578193457e4cba6f714b4acb72b00)]:
  - @tanstack/devtools-event-bus@0.4.0

## 0.3.12

### Patch Changes

- Updated dependencies []:
  - @tanstack/devtools-client@0.0.5

## 0.3.11

### Patch Changes

- Updated dependencies [[`f02a894`](https://github.com/TanStack/devtools/commit/f02a8941e7f0f0cfe44ffb370391267261f31f4e)]:
  - @tanstack/devtools-client@0.0.4

## 0.3.10

### Patch Changes

- Updated dependencies [[`d0567fc`](https://github.com/TanStack/devtools/commit/d0567fc9b710bec50bce1457e195091ddbe65cac)]:
  - @tanstack/devtools-event-bus@0.3.3

## 0.3.9

### Patch Changes

- add ignore to inject source for granular manipulation ([#223](https://github.com/TanStack/devtools/pull/223))

## 0.3.8

### Patch Changes

- fix issue where hosting providers would include devtools in production ([#220](https://github.com/TanStack/devtools/pull/220))

## 0.3.7

### Patch Changes

- Added plugin marketplace functionality into devtools ([#216](https://github.com/TanStack/devtools/pull/216))

- Updated dependencies [[`0b4a4a9`](https://github.com/TanStack/devtools/commit/0b4a4a9e57f3be7079166198f3e69fedd15c5b5d)]:
  - @tanstack/devtools-client@0.0.3

## 0.3.6

### Patch Changes

- Number of improvements to various parts of the DevTools: ([#162](https://github.com/TanStack/devtools/pull/162))

  - Update event client to allow users to disable it
  - Allow trigger to be completely hidden
  - Add a new package `@tanstack/devtools-client` to allow users to listen to events we emit from Vite.
  - Fix bugs inside of the DevTools like plugins being nuked on page refresh.

- Updated dependencies [[`5362ab5`](https://github.com/TanStack/devtools/commit/5362ab51b8cb539b15d91435d106fb09703f388f)]:
  - @tanstack/devtools-client@0.0.2

## 0.3.5

### Patch Changes

- revert fix for solid deduping ([#205](https://github.com/TanStack/devtools/pull/205))

## 0.3.4

### Patch Changes

- dedupe solid deps for no issues in the console ([#200](https://github.com/TanStack/devtools/pull/200))

## 0.3.3

### Patch Changes

- fix issue with sourcemaps and vite plugin ([#151](https://github.com/TanStack/devtools/pull/151))

## 0.3.2

### Patch Changes

- improve devtools removal and fix issues with css ([#148](https://github.com/TanStack/devtools/pull/148))

## 0.3.1

### Patch Changes

- improved accuracy of go to source to go to exact column and also improved accuracy of enhanced console logs to go to exact console log location ([#139](https://github.com/TanStack/devtools/pull/139))

## 0.3.0

### Minor Changes

- Allow the vite plugin to remove the devtools completely from the build output bundle for 0 production footprint ([#136](https://github.com/TanStack/devtools/pull/136))

### Patch Changes

- downgrade vite peer dep to support v6 ([#138](https://github.com/TanStack/devtools/pull/138))

## 0.2.14

### Patch Changes

- improve open-source by using location origin ([#132](https://github.com/TanStack/devtools/pull/132))

## 0.2.13

### Patch Changes

- improve open-source by using a 3rd party package ([#121](https://github.com/TanStack/devtools/pull/121))

## 0.2.12

### Patch Changes

- Updated dependencies [[`82a7617`](https://github.com/TanStack/devtools/commit/82a7617559777940cc6c96363112fd8c3d5d7dd5)]:
  - @tanstack/devtools-event-bus@0.3.2

## 0.2.11

### Patch Changes

- fix bug with https server ([#100](https://github.com/TanStack/devtools/pull/100))

## 0.2.10

### Patch Changes

- fix a bug for server event bus not connecting with clients properly ([#88](https://github.com/TanStack/devtools/pull/88))

- Updated dependencies [[`f85fcf5`](https://github.com/TanStack/devtools/commit/f85fcf5f73fdca80297707b8eb4211a7a1308aa1)]:
  - @tanstack/devtools-event-bus@0.3.1

## 0.2.9

### Patch Changes

- fix issue with ast transform ([#73](https://github.com/TanStack/devtools/pull/73))

## 0.2.8

### Patch Changes

- Updated dependencies [[`9feb9c3`](https://github.com/TanStack/devtools/commit/9feb9c33517bda2e515b00d423bedab2502c9981)]:
  - @tanstack/devtools-event-bus@0.3.0

## 0.2.7

### Patch Changes

- fix the config for inject config to be optional ([#68](https://github.com/TanStack/devtools/pull/68))

## 0.2.6

### Patch Changes

- fix bugs with go to source not passing in column line properly to config ([#66](https://github.com/TanStack/devtools/pull/66))

## 0.2.5

### Patch Changes

- add better handling for open source to respect parent info ([#61](https://github.com/TanStack/devtools/pull/61))

## 0.2.4

### Patch Changes

- Add go to source functionality to devtools ([#56](https://github.com/TanStack/devtools/pull/56))

## 0.2.3

### Patch Changes

- Add devtools vite plugin for enhanced functionalities ([#53](https://github.com/TanStack/devtools/pull/53))

- Updated dependencies [[`a7c5601`](https://github.com/TanStack/devtools/commit/a7c5601607a8f2ee293f23f10f434c623f0b7761)]:
  - @tanstack/devtools-event-bus@0.2.2

## 0.2.2

### Patch Changes

- exclude from production by default ([#45](https://github.com/TanStack/devtools/pull/45))

## 0.2.1

### Patch Changes

- add queued events to event bus ([#18](https://github.com/TanStack/devtools/pull/18))

## 0.2.0

### Minor Changes

- Added event bus functionality into @tanstack/devtools ([#11](https://github.com/TanStack/devtools/pull/11))
  - @tanstack/devtools now comes with an integrated Event Bus on the Client.
  - The Event Bus allows for seamless communication between different parts of your running application
    without tight coupling.
  - Exposed APIs for publishing and subscribing to events.
  - Added config for the client event bus
