# @tanstack/angular-devtools

## 0.0.17

### Patch Changes

- [#781](https://github.com/TanStack/devtools/pull/781) [`47e1494`](https://github.com/TanStack/devtools/commit/47e149480d192fa996f40bdbaad9fabaeda2e293) - Pass `inputs` and the plugin props (`theme`, `devtoolsOpen` and `visible`) to component inputs that have an `alias`. They never received a value, since the adapter set them by the name of their property and Angular only accepts the alias. In `inputs`, such an input can now be passed by its alias or by the name of its property. The alias wins when both are passed.

- [#680](https://github.com/TanStack/devtools/pull/680) [`5bf226e`](https://github.com/TanStack/devtools/commit/5bf226e37cdffb3df45ed32c50709d77d904128d) - Mount plugin pane and title components inside the devtools' containers instead of using the containers as their host elements. A component's host bindings, such as `class`, `style` or `id`, overwrote the container's own attributes, and stayed on it after the plugin switched to another component or its `render` became `null`. Each component now gets its own host element in the container, which is removed when the component is destroyed. A functional `render` receives that host element, which fills the pane, instead of the container. A plugin component that should fill the pane can give its host `:host { display: block; height: 100%; }`.

- [#674](https://github.com/TanStack/devtools/pull/674) [`d8f1cd1`](https://github.com/TanStack/devtools/commit/d8f1cd1ea84b82ab0d3038b9c9d32d2e64e31a06) - Keep plugin panes and titles mounted when the `plugins`, `config` or `eventBusConfig` input changes. They were destroyed, which also removed their containers from the devtools, so the panes went blank while the components rendered into them again were leaked. Components of plugins that stay are now updated in place, including new `inputs`, and replaced in the same container when the plugin switches to another component class. A pane whose `render` becomes `null` is removed, a lazy `render` that failed or resolved to nothing is tried again on its next render, and inputs that a new plugin no longer passes are reset to `undefined`.

- [#724](https://github.com/TanStack/devtools/pull/724) [`bab59ec`](https://github.com/TanStack/devtools/commit/bab59ec4d11de2acc11baf1946215f0fcbc81bfd) - Try a plugin pane again when the component that its `render` function returned or loaded threw in its first render. Such a pane stayed empty, even after the plugin switched to a `render` function for another component, and the error became an unhandled promise rejection. It is now logged and handled like a `render` function that rejects: the partly mounted component is removed, and the next render of the pane calls `render` again. Effects that a functional `render` creates are now destroyed with its pane, so they don't add up when it is called again.

- Updated dependencies [[`644a68b`](https://github.com/TanStack/devtools/commit/644a68bbeeb3ff9483f1b8de2d503e4e5b6b95ba), [`38df2b6`](https://github.com/TanStack/devtools/commit/38df2b6106663b5a41a32e408f56db183e402aab), [`8c25a2f`](https://github.com/TanStack/devtools/commit/8c25a2f2265f9afb06c5ef67254355d9237041a3), [`72fa7ad`](https://github.com/TanStack/devtools/commit/72fa7ad655856da62bfafd6f1786152ea00e82cf), [`6ec2aca`](https://github.com/TanStack/devtools/commit/6ec2aca2522bdced6c75441f25a3c69b7a653546), [`48b56f7`](https://github.com/TanStack/devtools/commit/48b56f7e9d057b2f6a27ea74bcac12c8ffe49072), [`c1efac9`](https://github.com/TanStack/devtools/commit/c1efac993a837a963be0207a4c720019d0277b41), [`87ec128`](https://github.com/TanStack/devtools/commit/87ec128584d7115dbfd1b7e5c5de4b58de00a0cd), [`88d976c`](https://github.com/TanStack/devtools/commit/88d976cc2fa79c4978729b831ef156d3ac81df80), [`4f49a63`](https://github.com/TanStack/devtools/commit/4f49a63c6cfecf61079716027aa7880d479bbb04), [`decdbd5`](https://github.com/TanStack/devtools/commit/decdbd50e9b4fc2b614f6feae3e8286ac35a2876)]:
  - @tanstack/devtools@0.18.0

## 0.0.16

### Patch Changes

- [#671](https://github.com/TanStack/devtools/pull/671) [`1410c34`](https://github.com/TanStack/devtools/commit/1410c343806a1f3a58b5d4d3535a968b4c271726) - Track rendered plugin components in a plain array instead of a signal that was never read reactively.

- [#675](https://github.com/TanStack/devtools/pull/675) [`fbc69f1`](https://github.com/TanStack/devtools/commit/fbc69f1759f5daa4c9309c16fa21a3b4b2ac3d23) - Store each rendered plugin component's `ComponentRef` in its pane or title entry instead of finding it by host element. Rendered output does not change.

- [#669](https://github.com/TanStack/devtools/pull/669) [`09cc777`](https://github.com/TanStack/devtools/commit/09cc777f8d6b44b27fb7cb2cb8cf970f665659c2) - Resolve function `inputs` for plugin panes and titles instead of spreading the function, and update the component's inputs when the signals it reads change.

- [#670](https://github.com/TanStack/devtools/pull/670) [`b950b60`](https://github.com/TanStack/devtools/commit/b950b609419e0283c5573d8a2548d41daed16afc) - Keep updating and destroying a plugin's pane and title components when the plugin changes the id of its host element, for example with `host: { id }`, instead of skipping the destroy of the pane and re-creating the title on every render.

- [#672](https://github.com/TanStack/devtools/pull/672) [`3ef3716`](https://github.com/TanStack/devtools/commit/3ef371600e59625ddbf3f27a80c8e11a62c114b7) - Set a plugin component's inputs before its first change detection, so they are already available in `ngOnInit` and in its first render instead of being `undefined`.

- [#668](https://github.com/TanStack/devtools/pull/668) [`4ec7fb3`](https://github.com/TanStack/devtools/commit/4ec7fb32e3c4d6972ef9bf3bbaabcdcf46f67cd0) - Update a plugin's pane component in place when the devtools render it again into the same container, for example on a theme change, instead of creating another component each time, and destroy the previous pane component when the plugin is rendered into a new container.

- [#664](https://github.com/TanStack/devtools/pull/664) [`a17a14c`](https://github.com/TanStack/devtools/commit/a17a14c10c96dba336afff175d54b6b562e9d392) - Destroy a custom `name` title component when the plugin strip removes its heading, for example when the plugin opens, instead of keeping it attached until the title is rendered again.

- Updated dependencies [[`6b77ed4`](https://github.com/TanStack/devtools/commit/6b77ed426c857e236533e4677b0091776a19ece8), [`eeaf0ce`](https://github.com/TanStack/devtools/commit/eeaf0ce4a9b278b0ccc90567e0eea7a81807cf4a), [`ee32afb`](https://github.com/TanStack/devtools/commit/ee32afb3dc8011242358bfee17e185fecc0614aa), [`e530cc2`](https://github.com/TanStack/devtools/commit/e530cc2ec7a4ce62f524f0913e19803c633f43b4), [`ebc290a`](https://github.com/TanStack/devtools/commit/ebc290a9dcb2b838ea53ba6dc3ba661b2e8d5708), [`157aada`](https://github.com/TanStack/devtools/commit/157aada9fabe26e4b8a167e23cb98fabaef0d1d0)]:
  - @tanstack/devtools@0.17.2

## 0.0.15

### Patch Changes

- [#636](https://github.com/TanStack/devtools/pull/636) [`068d785`](https://github.com/TanStack/devtools/commit/068d7854e2c82c0a017d8df2ed10268ef3521b11) - Always pass `customTrigger` and `openSourceUrl` to the devtools core when `config` changes, so removing them after mount clears them instead of keeping the previous value.

- [#621](https://github.com/TanStack/devtools/pull/621) [`b8e5440`](https://github.com/TanStack/devtools/commit/b8e5440b4327054f0d6103cfd8a566fcc40a7eb5) - Spread the devtools core's plugin props (`theme`, `devtoolsOpen`) into Angular plugin title components instead of passing the whole object as the `theme` input. Title components now receive `theme` as a string and also get `devtoolsOpen`; user-provided `inputs` still take precedence.

- [#623](https://github.com/TanStack/devtools/pull/623) [`02097a9`](https://github.com/TanStack/devtools/commit/02097a9fd020c49515e7854e0f634c77a51916c1) - Stop Angular plugin title components from accumulating. The devtools core renders a plugin's title again whenever `theme` or the open state changes, and when its strip entry is recreated; each render used to create another component that stayed attached until the whole devtools was torn down. The title component is now updated in place when it is rendered into the same container, and the previous one is destroyed when the container is recreated.

- Updated dependencies [[`908e24a`](https://github.com/TanStack/devtools/commit/908e24a7af4e00447ab1060cb20087e80b56d929), [`70adbda`](https://github.com/TanStack/devtools/commit/70adbdab109df2dfc9f3a2b796672b33b39c2bb3), [`3041c48`](https://github.com/TanStack/devtools/commit/3041c48e3458dd10996d84a08047fc6378962144), [`0c12637`](https://github.com/TanStack/devtools/commit/0c1263722208cd97dbda060facb8412d5adbb424)]:
  - @tanstack/devtools@0.17.1

## 0.0.14

### Patch Changes

- Updated dependencies [[`560cbec`](https://github.com/TanStack/devtools/commit/560cbec67149068e08671d89f3626019f255232b), [`e672e44`](https://github.com/TanStack/devtools/commit/e672e444a6cbf3f3e4acce57ad8167b0abcc2a74)]:
  - @tanstack/devtools@0.17.0

## 0.0.13

### Patch Changes

- Updated dependencies [[`8b3a032`](https://github.com/TanStack/devtools/commit/8b3a032c4709ecad6e3166c25627c326373d4142), [`f315fe8`](https://github.com/TanStack/devtools/commit/f315fe821b879bfadb1d38ce0d5c1c5ff3d8e988), [`7b5f1ee`](https://github.com/TanStack/devtools/commit/7b5f1eef8b9ac990cb4604f93a499581e1f3a5fb), [`9c58288`](https://github.com/TanStack/devtools/commit/9c58288d01882cac321ac176b3b664ac94a3ccf8), [`bbe529a`](https://github.com/TanStack/devtools/commit/bbe529ad6420c44cc56f01d14c3d660cd367f037), [`f4ca00c`](https://github.com/TanStack/devtools/commit/f4ca00c9e856ac954be11bfbcdbc94d33aca7355)]:
  - @tanstack/devtools@0.16.0

## 0.0.12

### Patch Changes

- Updated dependencies [[`02a67f1`](https://github.com/TanStack/devtools/commit/02a67f14ac6ae4569f9bb26f682467f599415210), [`589304f`](https://github.com/TanStack/devtools/commit/589304f46110a6f1b7370c8cfed97459e83f6069), [`dc61e1e`](https://github.com/TanStack/devtools/commit/dc61e1ea21a7fc57dfeab6ee6f212b57aea79447), [`45f39ee`](https://github.com/TanStack/devtools/commit/45f39ee91e8b4c04c79226cb3171b5686b782b35)]:
  - @tanstack/devtools@0.15.0

## 0.0.11

### Patch Changes

- Updated dependencies [[`4ecd46e`](https://github.com/TanStack/devtools/commit/4ecd46e2f910fb41f6269927880a0e5c47baeecb)]:
  - @tanstack/devtools@0.14.2

## 0.0.10

### Patch Changes

- Updated dependencies [[`cf8e678`](https://github.com/TanStack/devtools/commit/cf8e67875cca6d7e59ebb41db3fdbf98225b0c15), [`cf8e678`](https://github.com/TanStack/devtools/commit/cf8e67875cca6d7e59ebb41db3fdbf98225b0c15), [`cf8e678`](https://github.com/TanStack/devtools/commit/cf8e67875cca6d7e59ebb41db3fdbf98225b0c15)]:
  - @tanstack/devtools@0.14.1

## 0.0.9

### Patch Changes

- Updated dependencies [[`a46d1f5`](https://github.com/TanStack/devtools/commit/a46d1f59599c679a28208e6bba4b8d913b3ea8d2), [`a46d1f5`](https://github.com/TanStack/devtools/commit/a46d1f59599c679a28208e6bba4b8d913b3ea8d2)]:
  - @tanstack/devtools@0.14.0

## 0.0.8

### Patch Changes

- Updated dependencies [[`d061f0c`](https://github.com/TanStack/devtools/commit/d061f0cc3cd64101edd176ac097e2f0048035ac5)]:
  - @tanstack/devtools@0.13.0

## 0.0.7

### Patch Changes

- Updated dependencies [[`ea3c674`](https://github.com/TanStack/devtools/commit/ea3c6749b07f4328f1c9cb352c05135aa773a22f)]:
  - @tanstack/devtools@0.12.5

## 0.0.6

### Patch Changes

- Updated dependencies [[`cc8c81b`](https://github.com/TanStack/devtools/commit/cc8c81b9e2e26596dc27a87bba6954b3821145a7)]:
  - @tanstack/devtools@0.12.4

## 0.0.5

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

## 0.0.4

### Patch Changes

- Updated dependencies []:
  - @tanstack/devtools@0.12.2

## 0.0.3

### Patch Changes

- Updated dependencies [[`5ac65f8`](https://github.com/TanStack/devtools/commit/5ac65f80592c00c5d11605d86cef0576ea35db75)]:
  - @tanstack/devtools@0.12.1

## 0.0.2

### Patch Changes

- Updated dependencies [[`58e66f5`](https://github.com/TanStack/devtools/commit/58e66f5a2680537d0552d75c7e17d6ded62446f3)]:
  - @tanstack/devtools@0.12.0
