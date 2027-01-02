# @tanstack/devtools-rspack

## 0.1.6

### Patch Changes

- [#747](https://github.com/TanStack/devtools/pull/747) [`cdfda81`](https://github.com/TanStack/devtools/commit/cdfda818268a4ddf871ac7fb3f2aaa0c6b62e346) - Pipe console logs between the browser and the terminal in every app, whichever framework it uses. Before, this only worked in React, Solid and TanStack Start apps.

- [#743](https://github.com/TanStack/devtools/pull/743) [`897820c`](https://github.com/TanStack/devtools/commit/897820c4b2ac9d0d5b6acb3c367f1be04655a5e8) - Show server logs in the browser console when the dev server uses HTTPS, by sending them to a local HTTP server instead of one whose certificate the server runtime may not trust.

- [#742](https://github.com/TanStack/devtools/pull/742) [`6dce930`](https://github.com/TanStack/devtools/commit/6dce93067a261ab534732c435d008b3269a7b592) - Remove the package management listeners when the dev server closes, so that after a restart a request from the marketplace, such as installing a package, runs only once.

- [#744](https://github.com/TanStack/devtools/pull/744) [`b97a112`](https://github.com/TanStack/devtools/commit/b97a1124539bf8d81e9fcc02bcbcb140e1b06386) - Refuse event bus requests from other websites over WebSocket, server-sent events and POST. Localhost, IP addresses of the machine, the configured `host`, hosts listed in the `allowedHosts` of the dev server, the host of `client.webSocketURL` in Rspack, and origins listed in Vite's `server.cors.origin` are allowed, as are clients without an `Origin` header. Add other pages with the new `allowedHosts` and `allowedOrigins` options of `eventBusConfig`. Allowed pages can now also send events when they fall back to server-sent events.

- [#736](https://github.com/TanStack/devtools/pull/736) [`6e7fef0`](https://github.com/TanStack/devtools/commit/6e7fef01c09eeeef64bcbe0dd12418c4292303d5) - Open the file from the "Go to Source" links in console logs when the dev server uses HTTPS, by using its protocol instead of always `http`.

- [#739](https://github.com/TanStack/devtools/pull/739) [`72fa7ad`](https://github.com/TanStack/devtools/commit/72fa7ad655856da62bfafd6f1786152ea00e82cf) - Import marketplace plugins by names that their packages export. Installing the Accessibility, Form or Inertia devtools added an import that does not exist, which broke the app. A registry entry can now set `pluginImport.subpath`, for plugins like `@tanstack/devtools-a11y/react` that are not exported from the package itself. The Accessibility devtools are only added with the correct import if you update your devtools adapter (for example `@tanstack/react-devtools`) together with `@tanstack/devtools-vite` or `@tanstack/devtools-rspack`. Prefetch Heatmap is no longer added to the devtools after it is installed, because it cannot be used as a plugin.

  Plugins that the marketplace cannot add on its own, such as the Query, Router and Pacer devtools, now show a disabled "Add Manually" button once installed, instead of an "Add to Devtools" button that always failed. Bumping the version of a package they require no longer shows an error after it worked.

- [#751](https://github.com/TanStack/devtools/pull/751) [`e340e7b`](https://github.com/TanStack/devtools/commit/e340e7bcf32a7fd80007b69980f162b177fba147) - Connect the devtools to the dev server in Safari when the Rspack dev server uses HTTPS. The event bus now runs on the dev server and its port instead of on a separate HTTP server, which Safari blocks on HTTPS pages. As before, it only accepts connections from the same machine.

- [#737](https://github.com/TanStack/devtools/pull/737) [`47f5cb0`](https://github.com/TanStack/devtools/commit/47f5cb051766cc58df19c0b280c6494025f63942) - Send the current `package.json` when the marketplace opens, without waiting for the outdated dependencies. In a project where Rspack does not watch the `package.json` in the working directory, a package installed from the marketplace was shown as available again after a page reload, until the dev server restarted.

- [#731](https://github.com/TanStack/devtools/pull/731) [`26f0fe6`](https://github.com/TanStack/devtools/commit/26f0fe6c10585f16aea4d23916df79461d9079df) - Connect the browser to the port the event bus listens on after a dev server restart with Rspack's persistent cache, and wait for that port before compiling.

- [#733](https://github.com/TanStack/devtools/pull/733) [`4cfade2`](https://github.com/TanStack/devtools/commit/4cfade27839f37e3fa7e4ad42f82e0b25dd60948) - Use the current dev server port and protocol in "Go to Source" links and server console piping after a restart on another port, or a switch between HTTP and HTTPS, with Rspack's persistent cache.

- [#740](https://github.com/TanStack/devtools/pull/740) [`e0c99bf`](https://github.com/TanStack/devtools/commit/e0c99bf7035d5cd8e329734530bef0d8aae6269c) - Pipe console logs between the browser and the terminal in Solid 2 apps, which render from `@solidjs/web`.

- [#746](https://github.com/TanStack/devtools/pull/746) [`49b9a7d`](https://github.com/TanStack/devtools/commit/49b9a7d8be509cf26cb4c4e04f93eda220408e08) - Refuse requests from other websites to the dev server endpoints that open source files and pipe console logs, with the same `allowedHosts` and `allowedOrigins` as the event bus. "Go to Source" links in the browser console ask before they open the file if the app is not open on `localhost`. Export `checkAccess` from `@tanstack/devtools-event-bus/server`.

- Updated dependencies [[`cdfda81`](https://github.com/TanStack/devtools/commit/cdfda818268a4ddf871ac7fb3f2aaa0c6b62e346), [`897820c`](https://github.com/TanStack/devtools/commit/897820c4b2ac9d0d5b6acb3c367f1be04655a5e8), [`69360a1`](https://github.com/TanStack/devtools/commit/69360a1d586dff330f6b083f1e3da036d79cb5cb), [`e405fe6`](https://github.com/TanStack/devtools/commit/e405fe6560dbae8e6c13366ff5ac572687f28a4f), [`b97a112`](https://github.com/TanStack/devtools/commit/b97a1124539bf8d81e9fcc02bcbcb140e1b06386), [`117e84a`](https://github.com/TanStack/devtools/commit/117e84a112cbb2e84c000e21fe1be60bc70b00e2), [`bf3119e`](https://github.com/TanStack/devtools/commit/bf3119e4c8ee4c8abbe46d79da5c15843a517def), [`e6f39c3`](https://github.com/TanStack/devtools/commit/e6f39c32e45f2cb468417feb0c8802b535fe15de), [`6e7fef0`](https://github.com/TanStack/devtools/commit/6e7fef01c09eeeef64bcbe0dd12418c4292303d5), [`de9f33e`](https://github.com/TanStack/devtools/commit/de9f33e334aa55b28c546e3e25e4d66641fc9c20), [`72fa7ad`](https://github.com/TanStack/devtools/commit/72fa7ad655856da62bfafd6f1786152ea00e82cf), [`6b25894`](https://github.com/TanStack/devtools/commit/6b258947abafb18cf8eb677cfa43c2e950ca8bf5), [`3dc7fa3`](https://github.com/TanStack/devtools/commit/3dc7fa3048b4cc9e0370cc8637bc91b712b243f8), [`49b9a7d`](https://github.com/TanStack/devtools/commit/49b9a7d8be509cf26cb4c4e04f93eda220408e08), [`a7e90d9`](https://github.com/TanStack/devtools/commit/a7e90d9e1f97e7f849cde1b41dc2567aa38ec262), [`5df91db`](https://github.com/TanStack/devtools/commit/5df91dbf4e200b36d7efe31346b7dbdd72cc98f2)]:
  - @tanstack/devtools-bundler-core@0.1.6
  - @tanstack/devtools-event-bus@0.5.0
  - @tanstack/devtools-client@0.0.9

## 0.1.5

### Patch Changes

- Updated dependencies [[`50e2e39`](https://github.com/TanStack/devtools/commit/50e2e39bebe1a4150d00962e5b366b3b19c6506b), [`910316c`](https://github.com/TanStack/devtools/commit/910316c878fea5ab6a75141119eaadfdbc2b9038)]:
  - @tanstack/devtools-bundler-core@0.1.5

## 0.1.4

### Patch Changes

- [#541](https://github.com/TanStack/devtools/pull/541) [`df1464c`](https://github.com/TanStack/devtools/commit/df1464cdca80efa98b98930790046828255624ef) - Fix "Go to Source" for files outside the current working directory, for example a package in a monorepo or Vite run from another directory. The editor got a path with the working directory added twice. Also answer a missing or malformed `source` with `400` instead of leaving the request pending.

- [#545](https://github.com/TanStack/devtools/pull/545) [`d018c4c`](https://github.com/TanStack/devtools/commit/d018c4c99f3df90be0da57634f8bd883aa8efaa7) - Reject event bus requests to install a package when the name is not a valid npm package name. On macOS and Linux, run the package manager without a shell. Also reject a plugin import name that is not a JavaScript identifier, because it is written into your source file as code.

- Updated dependencies [[`ed8b314`](https://github.com/TanStack/devtools/commit/ed8b314173bf2d5550e75c27dbe435e18dc49805), [`012421f`](https://github.com/TanStack/devtools/commit/012421fcc31b6d4284fdc6083af2b773246469be), [`df1464c`](https://github.com/TanStack/devtools/commit/df1464cdca80efa98b98930790046828255624ef), [`d018c4c`](https://github.com/TanStack/devtools/commit/d018c4c99f3df90be0da57634f8bd883aa8efaa7)]:
  - @tanstack/devtools-bundler-core@0.1.4

## 0.1.3

### Patch Changes

- Updated dependencies [[`d337857`](https://github.com/TanStack/devtools/commit/d3378571fa56c8ab7a119c809a28d9a31adf9d81)]:
  - @tanstack/devtools-bundler-core@0.1.3

## 0.1.2

### Patch Changes

- Updated dependencies [[`2df2e04`](https://github.com/TanStack/devtools/commit/2df2e04080cb5f8a46d11c0466ec4fc763095bc2)]:
  - @tanstack/devtools-event-bus@0.4.3
  - @tanstack/devtools-bundler-core@0.1.2

## 0.1.1

### Patch Changes

- Updated dependencies [[`f4c35d2`](https://github.com/TanStack/devtools/commit/f4c35d29be14c88ff741a7104bf57900fae2299d)]:
  - @tanstack/devtools-bundler-core@0.1.1

## 0.1.0

### Minor Changes

- [#484](https://github.com/TanStack/devtools/pull/484) [`d6e9022`](https://github.com/TanStack/devtools/commit/d6e9022a8b59e86c377767d2f518f570d1d74e1b) - Add `@tanstack/devtools-rspack` — Rspack plugin with 1:1 feature parity to `@tanstack/devtools-vite` (source injection, enhanced logs, console piping, devtools removal on build, editor integration, event bus, package manager).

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

- Updated dependencies [[`d6e9022`](https://github.com/TanStack/devtools/commit/d6e9022a8b59e86c377767d2f518f570d1d74e1b), [`d6e9022`](https://github.com/TanStack/devtools/commit/d6e9022a8b59e86c377767d2f518f570d1d74e1b)]:
  - @tanstack/devtools-bundler-core@0.1.0
