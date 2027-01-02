# @tanstack/vue-devtools

## 0.2.32

### Patch Changes

- [#792](https://github.com/TanStack/devtools/pull/792) [`17f7ffa`](https://github.com/TanStack/devtools/commit/17f7ffa88fefd1f48a5625d136396290be001a8d) - Type `TanStackDevtools` in a way that works with every supported Vue version. With Vue 3.5.1 and older, its published type was a type error, and with `skipLibCheck` its props were not checked at all.

- [#776](https://github.com/TanStack/devtools/pull/776) [`b684269`](https://github.com/TanStack/devtools/commit/b684269c2609c42a1bd08c6edea20338d398f8cf) - Support `defaultOpen` in the plugins of `TanStackDevtools`, like in the other adapters. It was missing from `TanStackDevtoolsVuePlugin` and was not passed to the core, so a plugin with `defaultOpen: true` stayed closed unless it was the only one.

- [#790](https://github.com/TanStack/devtools/pull/790) [`436a74e`](https://github.com/TanStack/devtools/commit/436a74e8502ea92d6f92b6225bcc5bacaa16085a) - Declare `vue` as a peer dependency. The published code imports `vue` without declaring it, so the import failed in installs that do not hoist dependencies, and could load another version of Vue than the app in a monorepo with several versions.

- Updated dependencies [[`644a68b`](https://github.com/TanStack/devtools/commit/644a68bbeeb3ff9483f1b8de2d503e4e5b6b95ba), [`38df2b6`](https://github.com/TanStack/devtools/commit/38df2b6106663b5a41a32e408f56db183e402aab), [`8c25a2f`](https://github.com/TanStack/devtools/commit/8c25a2f2265f9afb06c5ef67254355d9237041a3), [`72fa7ad`](https://github.com/TanStack/devtools/commit/72fa7ad655856da62bfafd6f1786152ea00e82cf), [`6ec2aca`](https://github.com/TanStack/devtools/commit/6ec2aca2522bdced6c75441f25a3c69b7a653546), [`48b56f7`](https://github.com/TanStack/devtools/commit/48b56f7e9d057b2f6a27ea74bcac12c8ffe49072), [`c1efac9`](https://github.com/TanStack/devtools/commit/c1efac993a837a963be0207a4c720019d0277b41), [`87ec128`](https://github.com/TanStack/devtools/commit/87ec128584d7115dbfd1b7e5c5de4b58de00a0cd), [`88d976c`](https://github.com/TanStack/devtools/commit/88d976cc2fa79c4978729b831ef156d3ac81df80), [`4f49a63`](https://github.com/TanStack/devtools/commit/4f49a63c6cfecf61079716027aa7880d479bbb04), [`decdbd5`](https://github.com/TanStack/devtools/commit/decdbd50e9b4fc2b614f6feae3e8286ac35a2876)]:
  - @tanstack/devtools@0.18.0

## 0.2.31

### Patch Changes

- [#667](https://github.com/TanStack/devtools/pull/667) [`bfb70ab`](https://github.com/TanStack/devtools/commit/bfb70abb5aebbb82e7c53e6ecccd68872b7a4bdb) - Update a plugin pane in place when `render` is called again, the same way custom titles are updated, so panes keep their order. Rendered output does not change.

- [#666](https://github.com/TanStack/devtools/pull/666) [`1896260`](https://github.com/TanStack/devtools/commit/189626077496ab8c908747003d67eedda16037a4) - Teleport plugin panes to the element the core mounts them into instead of a `#id` selector. Vue resolved the selector in the main `document`, so a pane opened in the detached window, or opened again after its element was replaced, rendered empty.

- [#664](https://github.com/TanStack/devtools/pull/664) [`a17a14c`](https://github.com/TanStack/devtools/commit/a17a14c10c96dba336afff175d54b6b562e9d392) - Unmount a custom `name` title when the plugin strip removes its heading, for example when the plugin opens. A title is now tied to its heading element, so it renders again in the new heading after the plugin closes instead of staying in the removed one.

- Updated dependencies [[`6b77ed4`](https://github.com/TanStack/devtools/commit/6b77ed426c857e236533e4677b0091776a19ece8), [`eeaf0ce`](https://github.com/TanStack/devtools/commit/eeaf0ce4a9b278b0ccc90567e0eea7a81807cf4a), [`ee32afb`](https://github.com/TanStack/devtools/commit/ee32afb3dc8011242358bfee17e185fecc0614aa), [`e530cc2`](https://github.com/TanStack/devtools/commit/e530cc2ec7a4ce62f524f0913e19803c633f43b4), [`ebc290a`](https://github.com/TanStack/devtools/commit/ebc290a9dcb2b838ea53ba6dc3ba661b2e8d5708), [`157aada`](https://github.com/TanStack/devtools/commit/157aada9fabe26e4b8a167e23cb98fabaef0d1d0)]:
  - @tanstack/devtools@0.17.2

## 0.2.30

### Patch Changes

- [#634](https://github.com/TanStack/devtools/pull/634) [`d2a5eb6`](https://github.com/TanStack/devtools/commit/d2a5eb6367b4a0dee7ffbb4e4fe2735dc724e1a9) - Always pass `customTrigger` and `openSourceUrl` to the devtools core when `config` changes, so removing them after mount clears them instead of keeping the previous value.

- [#619](https://github.com/TanStack/devtools/pull/619) [`d1e33fc`](https://github.com/TanStack/devtools/commit/d1e33fc731ffb30701f5c0aeb86225aea5cd1533) - Spread the devtools core's plugin props (`theme`, `devtoolsOpen`) into Vue plugin and title components instead of passing the whole object as the `theme` prop. Plugin components now receive `theme` as a string and also get `devtoolsOpen`; user-provided `props` still take precedence.

- Updated dependencies [[`908e24a`](https://github.com/TanStack/devtools/commit/908e24a7af4e00447ab1060cb20087e80b56d929), [`70adbda`](https://github.com/TanStack/devtools/commit/70adbdab109df2dfc9f3a2b796672b33b39c2bb3), [`3041c48`](https://github.com/TanStack/devtools/commit/3041c48e3458dd10996d84a08047fc6378962144), [`0c12637`](https://github.com/TanStack/devtools/commit/0c1263722208cd97dbda060facb8412d5adbb424)]:
  - @tanstack/devtools@0.17.1

## 0.2.29

### Patch Changes

- Updated dependencies [[`560cbec`](https://github.com/TanStack/devtools/commit/560cbec67149068e08671d89f3626019f255232b), [`e672e44`](https://github.com/TanStack/devtools/commit/e672e444a6cbf3f3e4acce57ad8167b0abcc2a74)]:
  - @tanstack/devtools@0.17.0

## 0.2.28

### Patch Changes

- Updated dependencies [[`8b3a032`](https://github.com/TanStack/devtools/commit/8b3a032c4709ecad6e3166c25627c326373d4142), [`f315fe8`](https://github.com/TanStack/devtools/commit/f315fe821b879bfadb1d38ce0d5c1c5ff3d8e988), [`7b5f1ee`](https://github.com/TanStack/devtools/commit/7b5f1eef8b9ac990cb4604f93a499581e1f3a5fb), [`9c58288`](https://github.com/TanStack/devtools/commit/9c58288d01882cac321ac176b3b664ac94a3ccf8), [`bbe529a`](https://github.com/TanStack/devtools/commit/bbe529ad6420c44cc56f01d14c3d660cd367f037), [`f4ca00c`](https://github.com/TanStack/devtools/commit/f4ca00c9e856ac954be11bfbcdbc94d33aca7355)]:
  - @tanstack/devtools@0.16.0

## 0.2.27

### Patch Changes

- Updated dependencies [[`02a67f1`](https://github.com/TanStack/devtools/commit/02a67f14ac6ae4569f9bb26f682467f599415210), [`589304f`](https://github.com/TanStack/devtools/commit/589304f46110a6f1b7370c8cfed97459e83f6069), [`dc61e1e`](https://github.com/TanStack/devtools/commit/dc61e1ea21a7fc57dfeab6ee6f212b57aea79447), [`45f39ee`](https://github.com/TanStack/devtools/commit/45f39ee91e8b4c04c79226cb3171b5686b782b35)]:
  - @tanstack/devtools@0.15.0

## 0.2.26

### Patch Changes

- Updated dependencies [[`4ecd46e`](https://github.com/TanStack/devtools/commit/4ecd46e2f910fb41f6269927880a0e5c47baeecb)]:
  - @tanstack/devtools@0.14.2

## 0.2.25

### Patch Changes

- Updated dependencies [[`cf8e678`](https://github.com/TanStack/devtools/commit/cf8e67875cca6d7e59ebb41db3fdbf98225b0c15), [`cf8e678`](https://github.com/TanStack/devtools/commit/cf8e67875cca6d7e59ebb41db3fdbf98225b0c15), [`cf8e678`](https://github.com/TanStack/devtools/commit/cf8e67875cca6d7e59ebb41db3fdbf98225b0c15)]:
  - @tanstack/devtools@0.14.1

## 0.2.24

### Patch Changes

- Updated dependencies [[`a46d1f5`](https://github.com/TanStack/devtools/commit/a46d1f59599c679a28208e6bba4b8d913b3ea8d2), [`a46d1f5`](https://github.com/TanStack/devtools/commit/a46d1f59599c679a28208e6bba4b8d913b3ea8d2)]:
  - @tanstack/devtools@0.14.0

## 0.2.23

### Patch Changes

- Updated dependencies [[`d061f0c`](https://github.com/TanStack/devtools/commit/d061f0cc3cd64101edd176ac097e2f0048035ac5)]:
  - @tanstack/devtools@0.13.0

## 0.2.22

### Patch Changes

- Updated dependencies [[`ea3c674`](https://github.com/TanStack/devtools/commit/ea3c6749b07f4328f1c9cb352c05135aa773a22f)]:
  - @tanstack/devtools@0.12.5

## 0.2.21

### Patch Changes

- Updated dependencies [[`cc8c81b`](https://github.com/TanStack/devtools/commit/cc8c81b9e2e26596dc27a87bba6954b3821145a7)]:
  - @tanstack/devtools@0.12.4

## 0.2.20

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

## 0.2.19

### Patch Changes

- Updated dependencies []:
  - @tanstack/devtools@0.12.2

## 0.2.18

### Patch Changes

- Updated dependencies [[`5ac65f8`](https://github.com/TanStack/devtools/commit/5ac65f80592c00c5d11605d86cef0576ea35db75)]:
  - @tanstack/devtools@0.12.1

## 0.2.17

### Patch Changes

- Updated dependencies [[`58e66f5`](https://github.com/TanStack/devtools/commit/58e66f5a2680537d0552d75c7e17d6ded62446f3)]:
  - @tanstack/devtools@0.12.0

## 0.2.16

### Patch Changes

- Updated dependencies [[`aa32769`](https://github.com/TanStack/devtools/commit/aa32769932b2443a91f123f3213d687f35810d4b)]:
  - @tanstack/devtools@0.11.2

## 0.2.15

### Patch Changes

- Updated dependencies [[`e89cff4`](https://github.com/TanStack/devtools/commit/e89cff4b4e5953d66bac76567161dc7314d13850), [`e04bb11`](https://github.com/TanStack/devtools/commit/e04bb11becc87c1014d78fdda57eb810cdd16adf)]:
  - @tanstack/devtools@0.11.1

## 0.2.14

### Patch Changes

- Updated dependencies [[`7c33985`](https://github.com/TanStack/devtools/commit/7c339855988d03896cb42d00eeb555750a3a1aff), [`40db560`](https://github.com/TanStack/devtools/commit/40db560c00a3c5da9d5f98e138e8f59a2619f6ff)]:
  - @tanstack/devtools@0.11.0

## 0.2.13

### Patch Changes

- Updated dependencies [[`1451124`](https://github.com/TanStack/devtools/commit/1451124c079c0bd0fecf7bdf47b87a67f3780b23)]:
  - @tanstack/devtools@0.10.14

## 0.2.12

### Patch Changes

- Updated dependencies [[`644bcb3`](https://github.com/TanStack/devtools/commit/644bcb3ec5faa374f37882282eb01a37611ed0e2)]:
  - @tanstack/devtools@0.10.13

## 0.2.11

### Patch Changes

- Updated dependencies [[`0dfc04a`](https://github.com/TanStack/devtools/commit/0dfc04ab7ed3c770f7fbf7c7cb8f636403e1cf91)]:
  - @tanstack/devtools@0.10.12

## 0.2.10

### Patch Changes

- Updated dependencies [[`024ea7d`](https://github.com/TanStack/devtools/commit/024ea7d602728081fe465588fb5e10603b71ad72)]:
  - @tanstack/devtools@0.10.11

## 0.2.9

### Patch Changes

- Updated dependencies []:
  - @tanstack/devtools@0.10.10

## 0.2.8

### Patch Changes

- Updated dependencies []:
  - @tanstack/devtools@0.10.9

## 0.2.7

### Patch Changes

- Updated dependencies [[`d05a9af`](https://github.com/TanStack/devtools/commit/d05a9afb590503b464c584fd7f8314c50eb88339)]:
  - @tanstack/devtools@0.10.8

## 0.2.6

### Patch Changes

- Updated dependencies [[`cdb6c77`](https://github.com/TanStack/devtools/commit/cdb6c77b4d2156d2f6dbfce493f1a3f010109c13)]:
  - @tanstack/devtools@0.10.7

## 0.2.5

### Patch Changes

- Updated dependencies []:
  - @tanstack/devtools@0.10.6

## 0.2.4

### Patch Changes

- Updated dependencies [[`9f45788`](https://github.com/TanStack/devtools/commit/9f45788b4504bac69b4bd1ab64039a2410a350f1)]:
  - @tanstack/devtools@0.10.5

## 0.2.3

### Patch Changes

- Updated dependencies [[`a9e05c0`](https://github.com/TanStack/devtools/commit/a9e05c00c9d351eaa0ba89d54716dfa7a297b8af)]:
  - @tanstack/devtools@0.10.4

## 0.2.2

### Patch Changes

- Updated dependencies [[`e9f700c`](https://github.com/TanStack/devtools/commit/e9f700ce7d3327463a7c03ee8bdb1401452b18b1)]:
  - @tanstack/devtools@0.10.3

## 0.2.1

### Patch Changes

- Updated dependencies [[`adcf45c`](https://github.com/TanStack/devtools/commit/adcf45c434a0fa3d8f3d5d986606c2593a30a671)]:
  - @tanstack/devtools@0.10.2

## 0.2.0

### Minor Changes

- fix issues with apps dying if the server port is not available for the event bus ([#297](https://github.com/TanStack/devtools/pull/297))

### Patch Changes

- Updated dependencies []:
  - @tanstack/devtools@0.10.1

## 0.1.4

### Patch Changes

- Updated dependencies [[`b1de50b`](https://github.com/TanStack/devtools/commit/b1de50b7817c83f51aebfb870107461b51d03dd9)]:
  - @tanstack/devtools@0.10.0

## 0.1.3

### Patch Changes

- Updated dependencies [[`28a3f56`](https://github.com/TanStack/devtools/commit/28a3f56a19a08153feb991c2362847c033e00f66)]:
  - @tanstack/devtools@0.9.2

## 0.1.2

### Patch Changes

- Updated dependencies []:
  - @tanstack/devtools@0.9.1

## 0.1.1

### Patch Changes

- Updated dependencies [[`6d3bdc0`](https://github.com/TanStack/devtools/commit/6d3bdc045637503e7ddfe5253ad5f2dbaa27f593)]:
  - @tanstack/devtools@0.9.0

## 0.1.0

### Minor Changes

- feat: vue devtools ([#226](https://github.com/TanStack/devtools/pull/226))

### Patch Changes

- Updated dependencies [[`d781f4f`](https://github.com/TanStack/devtools/commit/d781f4f7588619bd042ba647a6cfa139b1430f46)]:
  - @tanstack/devtools@0.8.2

## 0.1.0

### Minor Changes

- Initial release of @tanstack/vue-devtools
