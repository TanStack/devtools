# Vue Framework Adapter Reference

## Import

```ts
import { createVuePlugin, createVuePanel } from '@tanstack/devtools-utils/vue'
import type { DevtoolsPanelProps } from '@tanstack/devtools-utils/vue'
```

## DevtoolsPanelProps

```ts
// NOTE: Vue includes 'system' -- unlike React/Solid/Preact
interface DevtoolsPanelProps {
  theme?: 'dark' | 'light' | 'system'
}
```

## createVuePlugin

Creates a `[Plugin, NoOpPlugin]` tuple from a Vue component.

Pass an options object, like in the other frameworks. Vue also accepts the name and the component as two arguments, `createVuePlugin(name, component)`, which cannot set `id` or `defaultOpen`.

### Signature

```ts
declare function createVuePlugin<TComponent extends Component>(options: {
  name: string
  id?: string
  defaultOpen?: boolean
  Component: TComponent
}): readonly [Plugin, NoOpPlugin]

declare function createVuePlugin<TComponent extends Component>(
  name: string,
  component: TComponent,
): readonly [Plugin, NoOpPlugin]
```

### Options

| Option        | Type                           | Required | Description                                                               |
| ------------- | ------------------------------ | -------- | ------------------------------------------------------------------------- |
| `name`        | `string`                       | Yes      | Display name shown in the devtools tab                                    |
| `id`          | `string`                       | No       | Unique identifier. If omitted, made from `name` and the plugin's position |
| `defaultOpen` | `boolean`                      | No       | Open the plugin when the devtools load with no plugin open                |
| `Component`   | `TComponent extends Component` | Yes      | Vue component to render in the panel                                      |

### Return Value

A `readonly [Plugin, NoOpPlugin]` tuple:

- **`Plugin(props)`** -- returns `{ name, id?, defaultOpen?, component, props }` where `component` is your Vue component. `@tanstack/vue-devtools` renders it with `{ ...pluginProps, ...props }`, and passes the same object as `devtoolsProps`.
- **`NoOpPlugin(props)`** -- returns the same metadata and `props`, but `component` renders nothing.

The type of `props` is inferred from `component`:

- Its custom props keep their types. When one is required, calling `Plugin()` without arguments is an error. When none is, `props` is `{}` if omitted.
- `theme`, `devtoolsOpen` and `visible` are optional when the component declares them, since the devtools pass them. A passed one overrides the value from the devtools, so `undefined` is only accepted when the component accepts it.
- A plugin prop that does not accept every value the devtools pass, such as `theme: 'dark'`, is required.
- A component with a `devtoolsProps` prop, such as one created with `createVuePanel`, takes the props it expects there, with the same rules.

An explicit type argument, as in `createVuePlugin<Props>(...)`, follows the same rules, except that a `devtoolsProps` prop is kept as it is. It needs a component typed as `DefineComponent<Props, {}, unknown>`, so prefer to leave it out.

### Source

```ts
// packages/devtools-utils/src/vue/plugin.ts
import type { Component } from 'vue'

function NoOp() {
  return null
}

// `VuePluginProps` infers the props from the component, and `PluginFactories` is the type of the
// returned tuple. Their definitions and the overloads are left out here.
export function createVuePlugin<TComponent extends Component>(
  ...args:
    | [options: PluginOptions<TComponent>]
    | [name: string, component: TComponent]
): PluginFactories<VuePluginProps<TComponent>, PluginConfig> {
  type Props = CustomProps<VuePluginProps<TComponent>>

  const { Component: component, ...config } =
    args.length === 1 ? args[0] : { name: args[0], Component: args[1] }

  function Plugin(props = {} as Props) {
    return {
      ...config,
      component,
      props,
    }
  }
  function NoOpPlugin(props = {} as Props) {
    return {
      ...config,
      component: NoOp,
      props,
    }
  }
  return [Plugin, NoOpPlugin] as const
}
```

### Usage

#### Basic

```vue
<!-- MyStorePanel.vue -->
<script setup lang="ts">
import type { DevtoolsPanelProps } from '@tanstack/devtools-utils/vue'

const props = defineProps<DevtoolsPanelProps>()
</script>

<template>
  <div :class="props.theme">
    <h2>My Store Devtools</h2>
  </div>
</template>
```

```ts
import { createVuePlugin } from '@tanstack/devtools-utils/vue'
import MyStorePanel from './MyStorePanel.vue'

const [MyPlugin, NoOpPlugin] = createVuePlugin({
  name: 'My Store',
  id: 'my-store',
  Component: MyStorePanel,
})
```

#### Using the Plugin

```ts
// The devtools pass `theme`, so a component without required props needs no argument
const plugin = MyPlugin()
// Returns: { name: 'My Store', id: 'my-store', component: MyStorePanel, props: {} }
```

#### Custom Props

```vue
<!-- MyStorePanel.vue -->
<script setup lang="ts">
import type { DevtoolsPanelProps } from '@tanstack/devtools-utils/vue'

interface Props extends DevtoolsPanelProps {
  storeName: string
}

const props = defineProps<Props>()
</script>

<template>
  <div :class="props.theme">{{ props.storeName }}</div>
</template>
```

```ts
MyPlugin({ storeName: 'cart' })

// Overrides the theme from the devtools, so the panel stays dark
MyPlugin({ storeName: 'cart', theme: 'dark' })

// Type error: `storeName` is required
MyPlugin()
```

#### Production Tree-Shaking

```ts
/// <reference types="vite/client" />

const [MyPlugin, NoOpPlugin] = createVuePlugin({
  name: 'My Store',
  Component: MyStorePanel,
})

const ActivePlugin = import.meta.env.DEV ? MyPlugin : NoOpPlugin
```

## createVuePanel

Wraps a class-based devtools core in a Vue `defineComponent`.

### Signature

```ts
declare function createVuePanel<
  TComponentProps extends DevtoolsPanelProps,
  TCoreDevtoolsClass extends {
    mount: (el: HTMLElement, theme?: DevtoolsPanelProps['theme']) => void
    unmount: () => void
  },
>(
  CoreClass: new (props: TComponentProps) => TCoreDevtoolsClass,
): readonly [Panel, NoOpPanel]
```

### Parameters

| Parameter   | Type                                                                           | Required | Description                                                                                      |
| ----------- | ------------------------------------------------------------------------------ | -------- | ------------------------------------------------------------------------------------------------ |
| `CoreClass` | `new (props: TComponentProps) => { mount(el, theme?): void; unmount(): void }` | Yes      | Class constructor. **Note:** Vue's constructor takes `props`, unlike React's no-arg constructor. |

### Return Value

A tuple of two Vue `DefineComponent`s:

- **`Panel`** -- Accepts `theme` and `devtoolsProps` as props. On `onMounted`, instantiates `CoreClass(devtoolsProps)` and calls `mount(el, theme)`. On `onUnmounted`, calls `unmount()`. Renders a `<div style="height:100%">`.
- **`NoOpPanel`** -- Renders `null`.

Both components have the type:

```ts
DefineComponent<{
  theme?: 'dark' | 'light' | 'system'
  devtoolsProps: TComponentProps
}>
```

### Source

```ts
// packages/devtools-utils/src/vue/panel.ts
export function createVuePanel<
  TComponentProps extends DevtoolsPanelProps,
  TCoreDevtoolsClass extends {
    mount: (el: HTMLElement, theme?: DevtoolsPanelProps['theme']) => void
    unmount: () => void
  },
>(CoreClass: new (props: TComponentProps) => TCoreDevtoolsClass) {
  const props = {
    theme: { type: String as () => DevtoolsPanelProps['theme'] },
    devtoolsProps: { type: Object as () => TComponentProps },
  }

  const Panel = defineComponent({
    props,
    setup(config) {
      const devToolRef = ref<HTMLElement | null>(null)
      const devtools = ref<TCoreDevtoolsClass | null>(null)
      onMounted(() => {
        const instance = new CoreClass(config.devtoolsProps as TComponentProps)
        devtools.value = instance
        if (devToolRef.value) {
          instance.mount(devToolRef.value, config.theme)
        }
      })
      onUnmounted(() => {
        if (devToolRef.value && devtools.value) {
          devtools.value.unmount()
        }
      })
      return () => h('div', { style: { height: '100%' }, ref: devToolRef })
    },
  })

  const NoOpPanel = defineComponent({
    props,
    setup() {
      return () => null
    },
  })

  return [Panel, NoOpPanel] as unknown as [
    DefineComponent<{
      theme?: DevtoolsPanelProps['theme']
      devtoolsProps: TComponentProps
    }>,
    DefineComponent<{
      theme?: DevtoolsPanelProps['theme']
      devtoolsProps: TComponentProps
    }>,
  ]
}
```

### Usage

```ts
import { createVuePanel, createVuePlugin } from '@tanstack/devtools-utils/vue'

class MyDevtoolsCore {
  constructor(private props: { theme?: string }) {}
  mount(el: HTMLElement, theme?: 'dark' | 'light' | 'system') {
    // render into el
  }
  unmount() {
    // cleanup
  }
}

// Step 1: Create panel from class
const [MyPanel, NoOpPanel] = createVuePanel(MyDevtoolsCore)

// Step 2: Create plugin from panel
const [MyPlugin, NoOpPlugin] = createVuePlugin({
  name: 'My Store',
  Component: MyPanel,
})
```

#### Using the Panel Directly in a Template

```vue
<template>
  <MyPanel theme="dark" :devtools-props="{/* ... */}" />
</template>
```

## Vue-Specific Gotchas

1. **`Component` in the factory, `component` in the plugin.** `createVuePlugin({ name, Component })` takes `Component`, like the other factories. The plugin objects it returns, and the ones written by hand for `@tanstack/vue-devtools`, have `component`.

2. **Plugin functions return the props.** `MyPlugin(props)` returns `component` and `props` next to the metadata, while React/Solid/Preact return a `render` function that merges them. The argument is only needed when the component has a required prop.

3. **Theme includes `'system'`.** Vue's `DevtoolsPanelProps` accepts `'dark' | 'light' | 'system'`, while all other frameworks only accept `'light' | 'dark'`.

4. **`id` and `defaultOpen` need the options object.** `createVuePlugin(name, component)` has no parameter for them.

5. **Panel constructor takes props.** `createVuePanel`'s `CoreClass` constructor receives props: `new CoreClass(devtoolsProps)`. React/Preact/Solid constructors take no arguments.

6. **`devtoolsProps` prop on panel.** The Vue panel component has a separate `devtoolsProps` prop for forwarding data to the core class, in addition to the `theme` prop.
