# @tanstack/devtools-bundler-core

## 0.1.6

### Patch Changes

- [#747](https://github.com/TanStack/devtools/pull/747) [`cdfda81`](https://github.com/TanStack/devtools/commit/cdfda818268a4ddf871ac7fb3f2aaa0c6b62e346) - Pipe console logs between the browser and the terminal in every app, whichever framework it uses. Before, this only worked in React, Solid and TanStack Start apps.

- [#743](https://github.com/TanStack/devtools/pull/743) [`897820c`](https://github.com/TanStack/devtools/commit/897820c4b2ac9d0d5b6acb3c367f1be04655a5e8) - Show server logs in the browser console when the dev server uses HTTPS, by sending them to a local HTTP server instead of one whose certificate the server runtime may not trust.

- [#744](https://github.com/TanStack/devtools/pull/744) [`b97a112`](https://github.com/TanStack/devtools/commit/b97a1124539bf8d81e9fcc02bcbcb140e1b06386) - Refuse event bus requests from other websites over WebSocket, server-sent events and POST. Localhost, IP addresses of the machine, the configured `host`, hosts listed in the `allowedHosts` of the dev server, the host of `client.webSocketURL` in Rspack, and origins listed in Vite's `server.cors.origin` are allowed, as are clients without an `Origin` header. Add other pages with the new `allowedHosts` and `allowedOrigins` options of `eventBusConfig`. Allowed pages can now also send events when they fall back to server-sent events.

- [#736](https://github.com/TanStack/devtools/pull/736) [`6e7fef0`](https://github.com/TanStack/devtools/commit/6e7fef01c09eeeef64bcbe0dd12418c4292303d5) - Open the file from the "Go to Source" links in console logs when the dev server uses HTTPS, by using its protocol instead of always `http`.

- [#727](https://github.com/TanStack/devtools/pull/727) [`de9f33e`](https://github.com/TanStack/devtools/commit/de9f33e334aa55b28c546e3e25e4d66641fc9c20) - Keep devtools imports that are still used outside the removed JSX when devtools are removed from a production build, so apps such as Vue with `<script setup lang="ts">` no longer fail with a `ReferenceError`.

- [#739](https://github.com/TanStack/devtools/pull/739) [`72fa7ad`](https://github.com/TanStack/devtools/commit/72fa7ad655856da62bfafd6f1786152ea00e82cf) - Import marketplace plugins by names that their packages export. Installing the Accessibility, Form or Inertia devtools added an import that does not exist, which broke the app. A registry entry can now set `pluginImport.subpath`, for plugins like `@tanstack/devtools-a11y/react` that are not exported from the package itself. The Accessibility devtools are only added with the correct import if you update your devtools adapter (for example `@tanstack/react-devtools`) together with `@tanstack/devtools-vite` or `@tanstack/devtools-rspack`. Prefetch Heatmap is no longer added to the devtools after it is installed, because it cannot be used as a plugin.

  Plugins that the marketplace cannot add on its own, such as the Query, Router and Pacer devtools, now show a disabled "Add Manually" button once installed, instead of an "Add to Devtools" button that always failed. Bumping the version of a package they require no longer shows an error after it worked.

- [#728](https://github.com/TanStack/devtools/pull/728) [`6b25894`](https://github.com/TanStack/devtools/commit/6b258947abafb18cf8eb677cfa43c2e950ca8bf5) - Resolve `emitOutdatedDeps` with `null` when the package manager's `outdated` command does not print a list of dependencies as JSON. The promise used to stay pending on empty or invalid output, such as that of Yarn 1, so the Vite and Rspack plugins never sent `package-json-read` to a mounted client. Errors that npm prints as JSON are no longer emitted as outdated dependencies.

- [#723](https://github.com/TanStack/devtools/pull/723) [`3dc7fa3`](https://github.com/TanStack/devtools/commit/3dc7fa3048b4cc9e0370cc8637bc91b712b243f8) - Keep the line break after a devtools element that is replaced with `null` when devtools are removed from a production build, so code without semicolons stays valid.

- [#746](https://github.com/TanStack/devtools/pull/746) [`49b9a7d`](https://github.com/TanStack/devtools/commit/49b9a7d8be509cf26cb4c4e04f93eda220408e08) - Refuse requests from other websites to the dev server endpoints that open source files and pipe console logs, with the same `allowedHosts` and `allowedOrigins` as the event bus. "Go to Source" links in the browser console ask before they open the file if the app is not open on `localhost`. Export `checkAccess` from `@tanstack/devtools-event-bus/server`.

- [#732](https://github.com/TanStack/devtools/pull/732) [`a7e90d9`](https://github.com/TanStack/devtools/commit/a7e90d9e1f97e7f849cde1b41dc2567aa38ec262) - Show server logs in the browser console when the server runs on Cloudflare Workers. The logs were only sent once 20 of them had piled up, because the runtime cancels the timer that sends them when the response ends.

- [#676](https://github.com/TanStack/devtools/pull/676) [`5df91db`](https://github.com/TanStack/devtools/commit/5df91dbf4e200b36d7efe31346b7dbdd72cc98f2) - Guard virtual-console argument serialization and fallback stringification against throwing `SecurityError` when logging cross-origin `Window` objects or proxies.

- Updated dependencies [[`69360a1`](https://github.com/TanStack/devtools/commit/69360a1d586dff330f6b083f1e3da036d79cb5cb), [`e405fe6`](https://github.com/TanStack/devtools/commit/e405fe6560dbae8e6c13366ff5ac572687f28a4f), [`b97a112`](https://github.com/TanStack/devtools/commit/b97a1124539bf8d81e9fcc02bcbcb140e1b06386), [`117e84a`](https://github.com/TanStack/devtools/commit/117e84a112cbb2e84c000e21fe1be60bc70b00e2), [`bf3119e`](https://github.com/TanStack/devtools/commit/bf3119e4c8ee4c8abbe46d79da5c15843a517def), [`e6f39c3`](https://github.com/TanStack/devtools/commit/e6f39c32e45f2cb468417feb0c8802b535fe15de), [`72fa7ad`](https://github.com/TanStack/devtools/commit/72fa7ad655856da62bfafd6f1786152ea00e82cf), [`49b9a7d`](https://github.com/TanStack/devtools/commit/49b9a7d8be509cf26cb4c4e04f93eda220408e08)]:
  - @tanstack/devtools-event-bus@0.5.0
  - @tanstack/devtools-client@0.0.9

## 0.1.5

### Patch Changes

- [#479](https://github.com/TanStack/devtools/pull/479) [`50e2e39`](https://github.com/TanStack/devtools/commit/50e2e39bebe1a4150d00962e5b366b3b19c6506b) - Preserve printf-style server log formatting when piping logs into the browser console.

- [#578](https://github.com/TanStack/devtools/pull/578) [`910316c`](https://github.com/TanStack/devtools/commit/910316c878fea5ab6a75141119eaadfdbc2b9038) - Remove imports of plugins used exclusively in the devtools `plugins` array (for example `plugins={[hotkeysDevtoolsPlugin()]}`) when stripping devtools from production builds. Preserve plugin imports still used by application code and retain the original import kinds in mixed declarations.

  A `walk()` visitor can return `false` to skip the current node’s children. Other return values allow traversal to continue.

## 0.1.4

### Patch Changes

- [#539](https://github.com/TanStack/devtools/pull/539) [`ed8b314`](https://github.com/TanStack/devtools/commit/ed8b314173bf2d5550e75c27dbe435e18dc49805) - Source injection no longer stops after the dev server parses a regex literal. Before this fix, a regex literal cached `value` as a child key of `Literal` nodes. Every later file with a string literal then threw during the walk and got zero `data-tsd-source` attributes.

- [#540](https://github.com/TanStack/devtools/pull/540) [`012421f`](https://github.com/TanStack/devtools/commit/012421fcc31b6d4284fdc6083af2b773246469be) - Stop the console pipe feedback loop with Vite 8 `server.forwardConsole`. The server side of the pipe no longer sends browser logs that Vite printed in the terminal back to the browser.

- [#541](https://github.com/TanStack/devtools/pull/541) [`df1464c`](https://github.com/TanStack/devtools/commit/df1464cdca80efa98b98930790046828255624ef) - Fix "Go to Source" for files outside the current working directory, for example a package in a monorepo or Vite run from another directory. The editor got a path with the working directory added twice. Also answer a missing or malformed `source` with `400` instead of leaving the request pending.

- [#545](https://github.com/TanStack/devtools/pull/545) [`d018c4c`](https://github.com/TanStack/devtools/commit/d018c4c99f3df90be0da57634f8bd883aa8efaa7) - Reject event bus requests to install a package when the name is not a valid npm package name. On macOS and Linux, run the package manager without a shell. Also reject a plugin import name that is not a JavaScript identifier, because it is written into your source file as code.

## 0.1.3

### Patch Changes

- [#498](https://github.com/TanStack/devtools/pull/498) [`d337857`](https://github.com/TanStack/devtools/commit/d3378571fa56c8ab7a119c809a28d9a31adf9d81) - chore: bump launch-editor to ^2.14.1 and picomatch to ^4.0.5 to resolve security advisories in shell-quote (GHSA-w7jw-789q-3m8p, GHSA-395f-4hp3-45gv) and picomatch (GHSA-c2c7-rcm5-vvqj, GHSA-3v7f-55p6-f55p)

  This only covers the `@tanstack/devtools-bundler-core` dependency path — its `launch-editor` dependency now resolves the patched `shell-quote@1.10.0`, and `picomatch` resolves `4.0.5`. A vulnerable `shell-quote@1.8.3` remains in the lockfile via `launch-editor@2.13.2`, pulled in by `@rspack/dev-server` in the `react-rspack-example` app's devDependencies; it is development-only and does not affect any published package.

## 0.1.2

### Patch Changes

- Updated dependencies [[`2df2e04`](https://github.com/TanStack/devtools/commit/2df2e04080cb5f8a46d11c0466ec4fc763095bc2)]:
  - @tanstack/devtools-event-bus@0.4.3

## 0.1.1

### Patch Changes

- [#480](https://github.com/TanStack/devtools/pull/480) [`f4c35d2`](https://github.com/TanStack/devtools/commit/f4c35d29be14c88ff741a7104bf57900fae2299d) - Fix devtools JSX removal logic.

## 0.1.0

### Minor Changes

- [#484](https://github.com/TanStack/devtools/pull/484) [`d6e9022`](https://github.com/TanStack/devtools/commit/d6e9022a8b59e86c377767d2f518f570d1d74e1b) - Introduce `@tanstack/devtools-bundler-core`, the framework-agnostic core (transforms, editor integration, package-manager, dev-state) shared by the TanStack devtools bundler plugins.

### Patch Changes

- [#484](https://github.com/TanStack/devtools/pull/484) [`d6e9022`](https://github.com/TanStack/devtools/commit/d6e9022a8b59e86c377767d2f518f570d1d74e1b) - Fix Rspack devtools integration on Windows and the plugin marketplace:
  - Normalize the module path before stripping `cwd` when building the
    "Go to Source" link and the injected `data-tsd-source` attribute, so
    Rspack's backslash module ids on Windows no longer leak an absolute path
    that the editor-open handler then fails to resolve.
  - Seed the shared in-process event target before wiring the package manager,
    so the plugin actually receives the client's `mounted` event and replies with
    `package-json-read`. Without this the plugin marketplace never populated under
    Rspack. Also gate the wiring on the compiler's `mode` (`isDev`) rather than
    `process.env.NODE_ENV`, which isn't set at `apply()` time under `rspack serve`.
