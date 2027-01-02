# Solid Framework Adapter Reference

## Import

```ts
import {
  createSolidPlugin,
  createSolidPanel,
} from '@tanstack/devtools-utils/solid'
// For class-based lazy loading (separate subpath)
import { constructCoreClass } from '@tanstack/devtools-utils/solid/class'
import type { DevtoolsPanelProps } from '@tanstack/devtools-utils/solid'
```

## DevtoolsPanelProps

```ts
interface DevtoolsPanelProps {
  theme?: 'light' | 'dark'
}
```

## createSolidPlugin

Creates a `[Plugin, NoOpPlugin]` tuple from a Solid component and plugin metadata. Same options-object API as React.

### Signature

```ts
declare function createSolidPlugin<
  TComponentProps extends object | undefined = DevtoolsPanelProps,
>(options: {
  name: string
  id?: string
  defaultOpen?: boolean
  Component: (props: TComponentProps) => JSX.Element
}): readonly [Plugin, NoOpPlugin]
```

### Parameters

| Parameter     | Type                                      | Required | Description                            |
| ------------- | ----------------------------------------- | -------- | -------------------------------------- |
| `name`        | `string`                                  | Yes      | Display name shown in the devtools tab |
| `id`          | `string`                                  | No       | Unique identifier for the plugin       |
| `defaultOpen` | `boolean`                                 | No       | Whether the plugin panel starts open   |
| `Component`   | `(props: TComponentProps) => JSX.Element` | Yes      | Solid component function               |

### Return Value

A `readonly [Plugin, NoOpPlugin]` tuple:

- **`Plugin(props?)`** -- returns `{ name, id?, defaultOpen?, render(el, pluginProps) }`. The `render` function renders `Component` with the plugin props and `props` combined through Solid's `merge`, so both stay reactive.
- **`NoOpPlugin(props?)`** -- returns the same shape but `render` returns `<></>`. It ignores `props`.

The type of `props` is inferred from `Component`:

- Its custom props keep their types. When one is required, calling `Plugin()` without arguments is an error.
- `theme`, `devtoolsOpen` and `visible` are optional, since the devtools pass them. A passed one overrides the value from the devtools, so `undefined` is only accepted when the component accepts it.
- A plugin prop that does not accept every value the devtools pass, such as `theme: 'dark'`, is required.

### Source

```tsx
// packages/devtools-utils/src/solid/plugin.tsx
/** @jsxImportSource @solidjs/web */

import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { DevtoolsPanelProps } from './panel'

// `PluginArgs` infers the arguments from the component. Its definition is left out here.
export function createSolidPlugin<
  TComponentProps extends object | undefined = DevtoolsPanelProps,
>({
  Component,
  ...config
}: {
  name: string
  id?: string
  defaultOpen?: boolean
  Component: (props: TComponentProps) => JSX.Element
}) {
  function Plugin<TPassedProps>(
    ...args: PluginArgs<NonNullable<TComponentProps>, TPassedProps>
  ) {
    const [customProps] = args
    return {
      ...config,
      render: (_el: HTMLElement, props: TanStackDevtoolsPluginProps) => {
        // `merge` reads each prop when it is used, so the plugin props stay reactive.
        const componentProps: object = merge(props, customProps)
        return <Component {...(componentProps as TComponentProps & object)} />
      },
    }
  }
  function NoOpPlugin<TPassedProps>(
    ..._args: PluginArgs<NonNullable<TComponentProps>, TPassedProps>
  ) {
    return {
      ...config,
      render: (_el: HTMLElement, _props: TanStackDevtoolsPluginProps) => <></>,
    }
  }
  return [Plugin, NoOpPlugin] as const
}
```

### Usage

#### Basic

```tsx
import { createSolidPlugin } from '@tanstack/devtools-utils/solid'

function MyStorePanel(props: { theme?: 'light' | 'dark' }) {
  return (
    <div class={props.theme === 'dark' ? 'dark' : 'light'}>
      <h2>My Store Devtools</h2>
    </div>
  )
}

const [MyPlugin, NoOpPlugin] = createSolidPlugin({
  name: 'My Store',
  id: 'my-store',
  defaultOpen: false,
  Component: MyStorePanel,
})
```

#### Inline Component

```tsx
const [MyPlugin, NoOpPlugin] = createSolidPlugin({
  name: 'My Store',
  Component: (props) => <MyStorePanel theme={props.theme} />,
})
```

#### Custom Props

```tsx
interface MyStorePanelProps extends DevtoolsPanelProps {
  storeName: string
}

const [MyPlugin, NoOpPlugin] = createSolidPlugin({
  name: 'My Store',
  Component: (props: MyStorePanelProps) => (
    <div class={props.theme}>{props.storeName}</div>
  ),
})

MyPlugin({ storeName: 'cart' })
```

To pass a reactive value, use a getter:

```tsx
const [storeName, setStoreName] = createSignal('cart')

MyPlugin({
  get storeName() {
    return storeName()
  },
})
```

#### Production Tree-Shaking

```tsx
/// <reference types="vite/client" />

const [MyPlugin, NoOpPlugin] = createSolidPlugin({
  name: 'My Store',
  Component: MyStorePanel,
})

const ActivePlugin = import.meta.env.DEV ? MyPlugin : NoOpPlugin
```

## createSolidPanel

Wraps a class-based devtools core in a Solid component.

### Signature

```ts
declare function createSolidPanel<
  TComponentProps extends DevtoolsPanelProps | undefined,
>(CoreClass: ClassType): readonly [Panel, NoOpPanel]
```

Where `ClassType` is `ReturnType<typeof constructCoreClass>[0]` -- a class with `mount(el, theme)` and `unmount()`.

### Return Value

- **`Panel`** -- A Solid component that:
  - Creates a `<div style={{ height: '100%' }}>` with a ref.
  - Instantiates `CoreClass` once, when the component is created.
  - Calls `core.mount(el, props)` inside `onSettled`.
  - Calls `core.unmount()` from the cleanup that `onSettled` returns.
- **`NoOpPanel`** -- Renders `<></>`.

### Source

```tsx
// packages/devtools-utils/src/solid/panel.tsx
/** @jsxImportSource @solidjs/web */

import { onSettled } from 'solid-js'
import type { ClassType } from './class'

export function createSolidPanel<
  TComponentProps extends DevtoolsPanelProps | undefined,
>(CoreClass: ClassType) {
  function Panel(props: TComponentProps) {
    let devToolRef: HTMLDivElement | undefined
    const devtools = new CoreClass()
    onSettled(() => {
      if (devToolRef) {
        devtools.mount(devToolRef, props)
      }
      return () => devtools.unmount()
    })
    return <div style={{ height: '100%' }} ref={devToolRef} />
  }

  function NoOpPanel(_props: TComponentProps) {
    return <></>
  }

  return [Panel, NoOpPanel] as const
}
```

### Usage

```tsx
import {
  createSolidPanel,
  createSolidPlugin,
} from '@tanstack/devtools-utils/solid'
import { constructCoreClass } from '@tanstack/devtools-utils/solid/class'

// Step 1: Build a core class with lazy loading
const [MyDevtoolsCore, NoOpCore] = constructCoreClass(
  () => import('./MyDevtoolsUI'),
)

// Step 2: Create panel from core class
const [MyPanel, NoOpPanel] = createSolidPanel(MyDevtoolsCore)

// Step 3: Create plugin from panel
const [MyPlugin, NoOpPlugin] = createSolidPlugin({
  name: 'My Store',
  Component: MyPanel,
})
```

## constructCoreClass

Solid has an additional utility for building lazy-loaded devtools cores. Import from the separate subpath `@tanstack/devtools-utils/solid/class`.

### Signature

```ts
declare function constructCoreClass(
  importFn: () => Promise<{ default: () => JSX.Element }>,
): readonly [DevtoolsCore, NoOpDevtoolsCore]
```

### Behavior

- **`DevtoolsCore`** -- Has an async `mount(el, theme)` that dynamically imports the component, then mounts it into `el`. Tracks mounting state to prevent double-mounting. Supports abort if `unmount()` is called during the async import.
- **`NoOpDevtoolsCore`** -- Extends `DevtoolsCore` but `mount` and `unmount` are no-ops.

### Usage

```ts
import { constructCoreClass } from '@tanstack/devtools-utils/solid/class'

const [DevtoolsCore, NoOpDevtoolsCore] = constructCoreClass(
  () => import('./MyDevtoolsPanel'),
)

// Use DevtoolsCore with createSolidPanel
// Use NoOpDevtoolsCore for production
```

## Solid-Specific Gotchas

1. **Component must be a function, not JSX.** The `Component` field expects a function `(props) => JSX.Element`, not evaluated JSX.

   ```tsx
   // WRONG -- <MyPanel /> is JSX.Element, not a component function
   Component: <MyPanel />

   // CORRECT -- pass the component function
   Component: MyStorePanel

   // ALSO CORRECT -- wrap in arrow function
   Component: (props) => <MyStorePanel theme={props.theme} />
   ```

2. **Solid props are accessed via `props.theme`, not destructured.** Solid's reactivity requires accessing props through the props object. Destructuring breaks reactivity.

   ```tsx
   // CAUTION -- destructuring may break reactivity tracking
   const Component = ({ theme }: DevtoolsPanelProps) => <div>{theme}</div>
   ```

   ```tsx
   // PREFERRED -- access via props object
   const Component = (props: DevtoolsPanelProps) => <div>{props.theme}</div>
   ```

3. **Default theme is `'dark'`.** If `props.theme` is undefined, the panel defaults to `'dark'`.

4. **Unmount is the cleanup `onSettled` returns.** Solid 2 replaces `onMount` with `onSettled`, and `onCleanup` cannot be registered inside it, so `createSolidPanel` returns the unmount from `onSettled`.

5. **Core class instantiation is eager.** `new CoreClass()` runs immediately when the Panel component is created, not lazily. The actual `mount` call happens in `onSettled`.

6. **`constructCoreClass` handles async import abort.** If `unmount()` is called while the dynamic import is still in flight, the mount is aborted cleanly. No need to handle this manually.
