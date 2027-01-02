# @tanstack/preact-devtools

## 0.10.19

### Patch Changes

- [#778](https://github.com/TanStack/devtools/pull/778) [`e4d3df6`](https://github.com/TanStack/devtools/commit/e4d3df6d6125106f84fb66859dae4dad8b01ef93) - `render`, `name` and `config.customTrigger` now accept every value that React or Preact can render, such as `null`, a string, a number or an array, and functions that return one. They only accepted an element before. A promise is a type error, since React throws on it or suspends the app, and Preact renders nothing. A falsy `customTrigger` keeps the default trigger.

- Updated dependencies [[`644a68b`](https://github.com/TanStack/devtools/commit/644a68bbeeb3ff9483f1b8de2d503e4e5b6b95ba), [`38df2b6`](https://github.com/TanStack/devtools/commit/38df2b6106663b5a41a32e408f56db183e402aab), [`8c25a2f`](https://github.com/TanStack/devtools/commit/8c25a2f2265f9afb06c5ef67254355d9237041a3), [`72fa7ad`](https://github.com/TanStack/devtools/commit/72fa7ad655856da62bfafd6f1786152ea00e82cf), [`6ec2aca`](https://github.com/TanStack/devtools/commit/6ec2aca2522bdced6c75441f25a3c69b7a653546), [`48b56f7`](https://github.com/TanStack/devtools/commit/48b56f7e9d057b2f6a27ea74bcac12c8ffe49072), [`c1efac9`](https://github.com/TanStack/devtools/commit/c1efac993a837a963be0207a4c720019d0277b41), [`87ec128`](https://github.com/TanStack/devtools/commit/87ec128584d7115dbfd1b7e5c5de4b58de00a0cd), [`88d976c`](https://github.com/TanStack/devtools/commit/88d976cc2fa79c4978729b831ef156d3ac81df80), [`4f49a63`](https://github.com/TanStack/devtools/commit/4f49a63c6cfecf61079716027aa7880d479bbb04), [`decdbd5`](https://github.com/TanStack/devtools/commit/decdbd50e9b4fc2b614f6feae3e8286ac35a2876)]:
  - @tanstack/devtools@0.18.0

## 0.10.18

### Patch Changes

- [#655](https://github.com/TanStack/devtools/pull/655) [`ee32afb`](https://github.com/TanStack/devtools/commit/ee32afb3dc8011242358bfee17e185fecc0614aa) - Keep each plugin's and title's portal container and element in one state entry. Closing a plugin pane still unmounts the plugin right away. A plugin whose `render` changes its mount element's `id` now renders. Before, its container and element were stored under different ids, so it never rendered. Custom titles now unmount when their heading leaves the plugin strip, releasing effects and subscriptions.

- Updated dependencies [[`6b77ed4`](https://github.com/TanStack/devtools/commit/6b77ed426c857e236533e4677b0091776a19ece8), [`eeaf0ce`](https://github.com/TanStack/devtools/commit/eeaf0ce4a9b278b0ccc90567e0eea7a81807cf4a), [`ee32afb`](https://github.com/TanStack/devtools/commit/ee32afb3dc8011242358bfee17e185fecc0614aa), [`e530cc2`](https://github.com/TanStack/devtools/commit/e530cc2ec7a4ce62f524f0913e19803c633f43b4), [`ebc290a`](https://github.com/TanStack/devtools/commit/ebc290a9dcb2b838ea53ba6dc3ba661b2e8d5708), [`157aada`](https://github.com/TanStack/devtools/commit/157aada9fabe26e4b8a167e23cb98fabaef0d1d0)]:
  - @tanstack/devtools@0.17.2

## 0.10.17

### Patch Changes

- [#630](https://github.com/TanStack/devtools/pull/630) [`9844c8b`](https://github.com/TanStack/devtools/commit/9844c8bc9117e227ce6f28766863cda6f0ba4f89) - Render the current `config.customTrigger`. The adapter read it once when the devtools were created, so a trigger passed in a later render was never shown. The trigger is now derived from `config.customTrigger` on every render.

- [#629](https://github.com/TanStack/devtools/pull/629) [`56c960b`](https://github.com/TanStack/devtools/commit/56c960b0723f1deb7e416dc67b96504bd4210a8d) - Unmount a plugin when its pane is closed. The adapter did not implement `destroy`, so the plugin stayed rendered into the detached pane element with its effects still running until the devtools unmounted. `destroy` now removes the plugin's portal and then calls the plugin's own `destroy`.

- [#633](https://github.com/TanStack/devtools/pull/633) [`16d7401`](https://github.com/TanStack/devtools/commit/16d740197ae08e92b9c5b9db3126d63cd8374dff) - Pass `customTrigger` and `openSourceUrl` to the devtools core when they change after mount. The core was created once and only received `plugins` afterwards, so adding or removing `customTrigger`, or changing `openSourceUrl`, had no effect on a mounted shell. Both keys are now always passed, so removing `customTrigger` brings the default trigger back instead of keeping the initial custom trigger. The trigger wrapper stays the same, so changing only the trigger element does not update the core.

- Updated dependencies [[`908e24a`](https://github.com/TanStack/devtools/commit/908e24a7af4e00447ab1060cb20087e80b56d929), [`70adbda`](https://github.com/TanStack/devtools/commit/70adbdab109df2dfc9f3a2b796672b33b39c2bb3), [`3041c48`](https://github.com/TanStack/devtools/commit/3041c48e3458dd10996d84a08047fc6378962144), [`0c12637`](https://github.com/TanStack/devtools/commit/0c1263722208cd97dbda060facb8412d5adbb424)]:
  - @tanstack/devtools@0.17.1

## 0.10.16

### Patch Changes

- Updated dependencies [[`560cbec`](https://github.com/TanStack/devtools/commit/560cbec67149068e08671d89f3626019f255232b), [`e672e44`](https://github.com/TanStack/devtools/commit/e672e444a6cbf3f3e4acce57ad8167b0abcc2a74)]:
  - @tanstack/devtools@0.17.0

## 0.10.15

### Patch Changes

- Updated dependencies [[`8b3a032`](https://github.com/TanStack/devtools/commit/8b3a032c4709ecad6e3166c25627c326373d4142), [`f315fe8`](https://github.com/TanStack/devtools/commit/f315fe821b879bfadb1d38ce0d5c1c5ff3d8e988), [`7b5f1ee`](https://github.com/TanStack/devtools/commit/7b5f1eef8b9ac990cb4604f93a499581e1f3a5fb), [`9c58288`](https://github.com/TanStack/devtools/commit/9c58288d01882cac321ac176b3b664ac94a3ccf8), [`bbe529a`](https://github.com/TanStack/devtools/commit/bbe529ad6420c44cc56f01d14c3d660cd367f037), [`f4ca00c`](https://github.com/TanStack/devtools/commit/f4ca00c9e856ac954be11bfbcdbc94d33aca7355)]:
  - @tanstack/devtools@0.16.0

## 0.10.14

### Patch Changes

- [#551](https://github.com/TanStack/devtools/pull/551) [`e122872`](https://github.com/TanStack/devtools/commit/e1228726f96f1210fed434b1c9976f165ec8c046) - Plugins, titles and custom triggers now see the context of the app that renders `<TanStackDevtools>`, so a plugin like `<PreactQueryDevtoolsPanel />` finds its `QueryClientProvider`. They used to render in a separate root with no context.

## 0.10.13

### Patch Changes

- Updated dependencies [[`02a67f1`](https://github.com/TanStack/devtools/commit/02a67f14ac6ae4569f9bb26f682467f599415210), [`589304f`](https://github.com/TanStack/devtools/commit/589304f46110a6f1b7370c8cfed97459e83f6069), [`dc61e1e`](https://github.com/TanStack/devtools/commit/dc61e1ea21a7fc57dfeab6ee6f212b57aea79447), [`45f39ee`](https://github.com/TanStack/devtools/commit/45f39ee91e8b4c04c79226cb3171b5686b782b35)]:
  - @tanstack/devtools@0.15.0

## 0.10.12

### Patch Changes

- Updated dependencies [[`4ecd46e`](https://github.com/TanStack/devtools/commit/4ecd46e2f910fb41f6269927880a0e5c47baeecb)]:
  - @tanstack/devtools@0.14.2

## 0.10.11

### Patch Changes

- Updated dependencies [[`cf8e678`](https://github.com/TanStack/devtools/commit/cf8e67875cca6d7e59ebb41db3fdbf98225b0c15), [`cf8e678`](https://github.com/TanStack/devtools/commit/cf8e67875cca6d7e59ebb41db3fdbf98225b0c15), [`cf8e678`](https://github.com/TanStack/devtools/commit/cf8e67875cca6d7e59ebb41db3fdbf98225b0c15)]:
  - @tanstack/devtools@0.14.1

## 0.10.10

### Patch Changes

- Updated dependencies [[`a46d1f5`](https://github.com/TanStack/devtools/commit/a46d1f59599c679a28208e6bba4b8d913b3ea8d2), [`a46d1f5`](https://github.com/TanStack/devtools/commit/a46d1f59599c679a28208e6bba4b8d913b3ea8d2)]:
  - @tanstack/devtools@0.14.0

## 0.10.9

### Patch Changes

- Updated dependencies [[`d061f0c`](https://github.com/TanStack/devtools/commit/d061f0cc3cd64101edd176ac097e2f0048035ac5)]:
  - @tanstack/devtools@0.13.0

## 0.10.8

### Patch Changes

- Updated dependencies [[`ea3c674`](https://github.com/TanStack/devtools/commit/ea3c6749b07f4328f1c9cb352c05135aa773a22f)]:
  - @tanstack/devtools@0.12.5

## 0.10.7

### Patch Changes

- Updated dependencies [[`cc8c81b`](https://github.com/TanStack/devtools/commit/cc8c81b9e2e26596dc27a87bba6954b3821145a7)]:
  - @tanstack/devtools@0.12.4

## 0.10.6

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
  - @tanstack/devtools@0.12.3

## 0.10.5

### Patch Changes

- Updated dependencies []:
  - @tanstack/devtools@0.12.2

## 0.10.4

### Patch Changes

- Updated dependencies [[`5ac65f8`](https://github.com/TanStack/devtools/commit/5ac65f80592c00c5d11605d86cef0576ea35db75)]:
  - @tanstack/devtools@0.12.1

## 0.10.3

### Patch Changes

- Updated dependencies [[`58e66f5`](https://github.com/TanStack/devtools/commit/58e66f5a2680537d0552d75c7e17d6ded62446f3)]:
  - @tanstack/devtools@0.12.0

## 0.10.2

### Patch Changes

- Updated dependencies [[`aa32769`](https://github.com/TanStack/devtools/commit/aa32769932b2443a91f123f3213d687f35810d4b)]:
  - @tanstack/devtools@0.11.2

## 0.10.1

### Patch Changes

- Updated dependencies [[`e89cff4`](https://github.com/TanStack/devtools/commit/e89cff4b4e5953d66bac76567161dc7314d13850), [`e04bb11`](https://github.com/TanStack/devtools/commit/e04bb11becc87c1014d78fdda57eb810cdd16adf)]:
  - @tanstack/devtools@0.11.1

## 0.10.0

### Minor Changes

- Change the way props are passed to the plugins ([#319](https://github.com/TanStack/devtools/pull/319))

### Patch Changes

- Updated dependencies [[`7c33985`](https://github.com/TanStack/devtools/commit/7c339855988d03896cb42d00eeb555750a3a1aff), [`40db560`](https://github.com/TanStack/devtools/commit/40db560c00a3c5da9d5f98e138e8f59a2619f6ff)]:
  - @tanstack/devtools@0.11.0

## 0.9.18

### Patch Changes

- Updated dependencies [[`1451124`](https://github.com/TanStack/devtools/commit/1451124c079c0bd0fecf7bdf47b87a67f3780b23)]:
  - @tanstack/devtools@0.10.14

## 0.9.17

### Patch Changes

- Updated dependencies [[`644bcb3`](https://github.com/TanStack/devtools/commit/644bcb3ec5faa374f37882282eb01a37611ed0e2)]:
  - @tanstack/devtools@0.10.13

## 0.9.16

### Patch Changes

- Updated dependencies [[`0dfc04a`](https://github.com/TanStack/devtools/commit/0dfc04ab7ed3c770f7fbf7c7cb8f636403e1cf91)]:
  - @tanstack/devtools@0.10.12

## 0.9.15

### Patch Changes

- Updated dependencies [[`024ea7d`](https://github.com/TanStack/devtools/commit/024ea7d602728081fe465588fb5e10603b71ad72)]:
  - @tanstack/devtools@0.10.11

## 0.9.14

### Patch Changes

- Updated dependencies []:
  - @tanstack/devtools@0.10.10

## 0.9.13

### Patch Changes

- Updated dependencies []:
  - @tanstack/devtools@0.10.9

## 0.9.12

### Patch Changes

- Updated dependencies [[`d05a9af`](https://github.com/TanStack/devtools/commit/d05a9afb590503b464c584fd7f8314c50eb88339)]:
  - @tanstack/devtools@0.10.8

## 0.9.11

### Patch Changes

- Updated dependencies [[`cdb6c77`](https://github.com/TanStack/devtools/commit/cdb6c77b4d2156d2f6dbfce493f1a3f010109c13)]:
  - @tanstack/devtools@0.10.7

## 0.9.10

### Patch Changes

- Updated dependencies []:
  - @tanstack/devtools@0.10.6

## 0.9.9

### Patch Changes

- Updated dependencies [[`9f45788`](https://github.com/TanStack/devtools/commit/9f45788b4504bac69b4bd1ab64039a2410a350f1)]:
  - @tanstack/devtools@0.10.5

## 0.9.8

### Patch Changes

- Updated dependencies [[`a9e05c0`](https://github.com/TanStack/devtools/commit/a9e05c00c9d351eaa0ba89d54716dfa7a297b8af)]:
  - @tanstack/devtools@0.10.4

## 0.9.7

### Patch Changes

- Updated dependencies [[`e9f700c`](https://github.com/TanStack/devtools/commit/e9f700ce7d3327463a7c03ee8bdb1401452b18b1)]:
  - @tanstack/devtools@0.10.3

## 0.9.6

### Patch Changes

- Updated dependencies [[`adcf45c`](https://github.com/TanStack/devtools/commit/adcf45c434a0fa3d8f3d5d986606c2593a30a671)]:
  - @tanstack/devtools@0.10.2

## 0.9.5

### Patch Changes

- Updated dependencies []:
  - @tanstack/devtools@0.10.1

## 0.9.4

### Patch Changes

- Updated dependencies [[`b1de50b`](https://github.com/TanStack/devtools/commit/b1de50b7817c83f51aebfb870107461b51d03dd9)]:
  - @tanstack/devtools@0.10.0

## 0.9.3

### Patch Changes

- Updated dependencies [[`28a3f56`](https://github.com/TanStack/devtools/commit/28a3f56a19a08153feb991c2362847c033e00f66)]:
  - @tanstack/devtools@0.9.2

## 0.9.2

### Patch Changes

- Updated dependencies []:
  - @tanstack/devtools@0.9.1

## 0.9.1

### Patch Changes

- Updated dependencies [[`6d3bdc0`](https://github.com/TanStack/devtools/commit/6d3bdc045637503e7ddfe5253ad5f2dbaa27f593)]:
  - @tanstack/devtools@0.9.0

## 0.9.0

### Minor Changes

- feat: add preact adapter for devtools. Add preact to devtool-utils ([#283](https://github.com/TanStack/devtools/pull/283))

## 0.8.2

### Patch Changes

- Initial release of Preact devtools adapter
