# @tanstack/svelte-devtools

## 0.1.12

### Patch Changes

- Updated dependencies [[`644a68b`](https://github.com/TanStack/devtools/commit/644a68bbeeb3ff9483f1b8de2d503e4e5b6b95ba), [`38df2b6`](https://github.com/TanStack/devtools/commit/38df2b6106663b5a41a32e408f56db183e402aab), [`8c25a2f`](https://github.com/TanStack/devtools/commit/8c25a2f2265f9afb06c5ef67254355d9237041a3), [`72fa7ad`](https://github.com/TanStack/devtools/commit/72fa7ad655856da62bfafd6f1786152ea00e82cf), [`6ec2aca`](https://github.com/TanStack/devtools/commit/6ec2aca2522bdced6c75441f25a3c69b7a653546), [`48b56f7`](https://github.com/TanStack/devtools/commit/48b56f7e9d057b2f6a27ea74bcac12c8ffe49072), [`c1efac9`](https://github.com/TanStack/devtools/commit/c1efac993a837a963be0207a4c720019d0277b41), [`87ec128`](https://github.com/TanStack/devtools/commit/87ec128584d7115dbfd1b7e5c5de4b58de00a0cd), [`88d976c`](https://github.com/TanStack/devtools/commit/88d976cc2fa79c4978729b831ef156d3ac81df80), [`4f49a63`](https://github.com/TanStack/devtools/commit/4f49a63c6cfecf61079716027aa7880d479bbb04), [`decdbd5`](https://github.com/TanStack/devtools/commit/decdbd50e9b4fc2b614f6feae3e8286ac35a2876)]:
  - @tanstack/devtools@0.18.0

## 0.1.11

### Patch Changes

- [#664](https://github.com/TanStack/devtools/pull/664) [`a17a14c`](https://github.com/TanStack/devtools/commit/a17a14c10c96dba336afff175d54b6b562e9d392) - Unmount a custom `name` title when the plugin strip removes its heading, for example when the plugin opens, instead of keeping it until the devtools are destroyed.

- Updated dependencies [[`6b77ed4`](https://github.com/TanStack/devtools/commit/6b77ed426c857e236533e4677b0091776a19ece8), [`eeaf0ce`](https://github.com/TanStack/devtools/commit/eeaf0ce4a9b278b0ccc90567e0eea7a81807cf4a), [`ee32afb`](https://github.com/TanStack/devtools/commit/ee32afb3dc8011242358bfee17e185fecc0614aa), [`e530cc2`](https://github.com/TanStack/devtools/commit/e530cc2ec7a4ce62f524f0913e19803c633f43b4), [`ebc290a`](https://github.com/TanStack/devtools/commit/ebc290a9dcb2b838ea53ba6dc3ba661b2e8d5708), [`157aada`](https://github.com/TanStack/devtools/commit/157aada9fabe26e4b8a167e23cb98fabaef0d1d0)]:
  - @tanstack/devtools@0.17.2

## 0.1.10

### Patch Changes

- [#635](https://github.com/TanStack/devtools/pull/635) [`31d0385`](https://github.com/TanStack/devtools/commit/31d038505ef37728b47a4ff663433f4b76850583) - Always pass `customTrigger` and `openSourceUrl` to the devtools core when `config` changes, so removing them after mount clears them instead of keeping the previous value.

- Updated dependencies [[`908e24a`](https://github.com/TanStack/devtools/commit/908e24a7af4e00447ab1060cb20087e80b56d929), [`70adbda`](https://github.com/TanStack/devtools/commit/70adbdab109df2dfc9f3a2b796672b33b39c2bb3), [`3041c48`](https://github.com/TanStack/devtools/commit/3041c48e3458dd10996d84a08047fc6378962144), [`0c12637`](https://github.com/TanStack/devtools/commit/0c1263722208cd97dbda060facb8412d5adbb424)]:
  - @tanstack/devtools@0.17.1

## 0.1.9

### Patch Changes

- [#565](https://github.com/TanStack/devtools/pull/565) [`8cd7dc1`](https://github.com/TanStack/devtools/commit/8cd7dc1864fb92ce582356a1ef9f4e10961b4b04) - Import `./types` with a `.js` extension so the published declarations resolve under `moduleResolution: "NodeNext"` and `"Node16"`. Before this fix, those setups reported `TS2835` with `skipLibCheck: false`, and with `skipLibCheck: true` the `<TanStackDevtools />` props and the exported plugin types silently became `any`.

- Updated dependencies [[`560cbec`](https://github.com/TanStack/devtools/commit/560cbec67149068e08671d89f3626019f255232b), [`e672e44`](https://github.com/TanStack/devtools/commit/e672e444a6cbf3f3e4acce57ad8167b0abcc2a74)]:
  - @tanstack/devtools@0.17.0

## 0.1.8

### Patch Changes

- Updated dependencies [[`8b3a032`](https://github.com/TanStack/devtools/commit/8b3a032c4709ecad6e3166c25627c326373d4142), [`f315fe8`](https://github.com/TanStack/devtools/commit/f315fe821b879bfadb1d38ce0d5c1c5ff3d8e988), [`7b5f1ee`](https://github.com/TanStack/devtools/commit/7b5f1eef8b9ac990cb4604f93a499581e1f3a5fb), [`9c58288`](https://github.com/TanStack/devtools/commit/9c58288d01882cac321ac176b3b664ac94a3ccf8), [`bbe529a`](https://github.com/TanStack/devtools/commit/bbe529ad6420c44cc56f01d14c3d660cd367f037), [`f4ca00c`](https://github.com/TanStack/devtools/commit/f4ca00c9e856ac954be11bfbcdbc94d33aca7355)]:
  - @tanstack/devtools@0.16.0

## 0.1.7

### Patch Changes

- Updated dependencies [[`02a67f1`](https://github.com/TanStack/devtools/commit/02a67f14ac6ae4569f9bb26f682467f599415210), [`589304f`](https://github.com/TanStack/devtools/commit/589304f46110a6f1b7370c8cfed97459e83f6069), [`dc61e1e`](https://github.com/TanStack/devtools/commit/dc61e1ea21a7fc57dfeab6ee6f212b57aea79447), [`45f39ee`](https://github.com/TanStack/devtools/commit/45f39ee91e8b4c04c79226cb3171b5686b782b35)]:
  - @tanstack/devtools@0.15.0

## 0.1.6

### Patch Changes

- [#502](https://github.com/TanStack/devtools/pull/502) [`f82de5f`](https://github.com/TanStack/devtools/commit/f82de5f6d22f894d9d3f5111258b72218864bb75) - Package the Svelte adapter as Svelte source, expose the Svelte export condition, and generate Svelte 5 component prop types without recompiling generated runtime code.

## 0.1.5

### Patch Changes

- [#504](https://github.com/TanStack/devtools/pull/504) [`f1584c7`](https://github.com/TanStack/devtools/commit/f1584c7db4df0a700448b482282fde3138079cc1) - Align Svelte panel construction and plugin metadata with the other framework factories, use compiled Svelte components to own panel and no-op lifecycles, forward shared plugin props through the Svelte adapter, and update mounted component props without resetting their state.

- Updated dependencies [[`4ecd46e`](https://github.com/TanStack/devtools/commit/4ecd46e2f910fb41f6269927880a0e5c47baeecb)]:
  - @tanstack/devtools@0.14.2

## 0.1.4

### Patch Changes

- Updated dependencies [[`cf8e678`](https://github.com/TanStack/devtools/commit/cf8e67875cca6d7e59ebb41db3fdbf98225b0c15), [`cf8e678`](https://github.com/TanStack/devtools/commit/cf8e67875cca6d7e59ebb41db3fdbf98225b0c15), [`cf8e678`](https://github.com/TanStack/devtools/commit/cf8e67875cca6d7e59ebb41db3fdbf98225b0c15)]:
  - @tanstack/devtools@0.14.1

## 0.1.3

### Patch Changes

- Updated dependencies [[`a46d1f5`](https://github.com/TanStack/devtools/commit/a46d1f59599c679a28208e6bba4b8d913b3ea8d2), [`a46d1f5`](https://github.com/TanStack/devtools/commit/a46d1f59599c679a28208e6bba4b8d913b3ea8d2)]:
  - @tanstack/devtools@0.14.0

## 0.1.2

### Patch Changes

- Updated dependencies [[`d061f0c`](https://github.com/TanStack/devtools/commit/d061f0cc3cd64101edd176ac097e2f0048035ac5)]:
  - @tanstack/devtools@0.13.0

## 0.1.1

### Patch Changes

- Updated dependencies [[`ea3c674`](https://github.com/TanStack/devtools/commit/ea3c6749b07f4328f1c9cb352c05135aa773a22f)]:
  - @tanstack/devtools@0.12.5

## 0.1.0

### Minor Changes

- [#366](https://github.com/TanStack/devtools/pull/366) [`d7c5a93`](https://github.com/TanStack/devtools/commit/d7c5a93710d61ed31dedccc627b74551ea97da7e) - feat: add Svelte 5 adapter and devtools-utils Svelte factories
