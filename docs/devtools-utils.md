---
title: Using devtools-utils
id: devtools-utils
---

`@tanstack/devtools-utils` provides factory functions that simplify creating devtools plugins for each framework. Instead of manually wiring up render functions and no-op variants, these helpers produce correctly-typed plugin objects (and their production-safe no-op counterparts) from your components. Each framework has its own subpath export with an API tailored to that framework's conventions.

## Installation

```bash
npm install @tanstack/devtools-utils
```

## DevtoolsPanelProps

Every panel component receives a `theme` prop so the panel can match the devtools shell appearance. The interface is defined per-framework in each subpath:

```ts
interface DevtoolsPanelProps {
  theme?: 'light' | 'dark'
}
```

> The Vue and Svelte variants additionally accept `'system'` as a theme value.

Import it from the framework-specific subpath:

```ts
// React
import type { DevtoolsPanelProps } from '@tanstack/devtools-utils/react'

// Solid
import type { DevtoolsPanelProps } from '@tanstack/devtools-utils/solid'

// Preact
import type { DevtoolsPanelProps } from '@tanstack/devtools-utils/preact'

// Vue
import type { DevtoolsPanelProps } from '@tanstack/devtools-utils/vue'

// Svelte
import type { DevtoolsPanelProps } from '@tanstack/devtools-utils/svelte'

// Angular
import type { DevtoolsPanelProps } from '@tanstack/devtools-utils/angular'
```

## React

### createReactPlugin

Creates a `[Plugin, NoOpPlugin]` tuple from a React component and plugin metadata.

**Signature:**

```ts
function createReactPlugin<
  TComponentProps extends object | undefined = DevtoolsPanelProps,
>(options: {
  name: string
  id?: string
  defaultOpen?: boolean
  Component: (props: TComponentProps) => Exclude<ReactNode, Promise<unknown>>
}): readonly [Plugin, NoOpPlugin]
```

**Usage:**

```tsx
import { createReactPlugin } from '@tanstack/devtools-utils/react'

const [MyPlugin, NoOpPlugin] = createReactPlugin({
  name: 'My Store',
  id: 'my-store',
  defaultOpen: false,
  Component: ({ theme }) => <MyStorePanel theme={theme} />,
})
```

`Component` can return any value React can render, such as `null` or a string, except a promise, since React does not support async components on the client.

The returned tuple contains two factory functions:

- **`Plugin(props?)`** -- returns a plugin object with `name`, `id`, `defaultOpen`, and a `render` function that renders your `Component` with the current plugin props, merged with `props`.
- **`NoOpPlugin(props?)`** -- returns a plugin object with the same metadata but a `render` function that renders an empty fragment. Use this for production builds where you want to strip devtools out.

A common pattern for tree-shaking:

```tsx
const [MyPlugin, NoOpPlugin] = createReactPlugin({ /* ... */ })

const ActivePlugin = process.env.NODE_ENV === 'development' ? MyPlugin : NoOpPlugin
```

**Custom props:**

Pass extra props for your `Component` to `Plugin`. Their type is inferred from the component:

```tsx
interface MyStorePanelProps extends DevtoolsPanelProps {
  storeName: string
}

const [MyPlugin, NoOpPlugin] = createReactPlugin({
  name: 'My Store',
  Component: ({ storeName, theme }: MyStorePanelProps) => (
    <MyStorePanel name={storeName} theme={theme} />
  ),
})

MyPlugin({ storeName: 'cart' })
```

- The custom props that the component requires are required. When it requires none, you can call `Plugin()` without arguments.
- `theme`, `devtoolsOpen` and `visible` are optional, since the devtools pass them. If you pass one, it overrides the value from the devtools, so `undefined` is only accepted when the component accepts it.
- If the component does not accept every value the devtools pass for one of them, such as `theme: 'dark'`, that prop is required.

`NoOpPlugin` takes the same props and ignores them.

### createReactPanel

For library authors shipping a class-based devtools core that exposes `mount(el, props)` and `unmount()` methods. This factory wraps that class in a React component that handles mounting into a `div`, passing the complete plugin props, and cleaning up on unmount.

**Signature:**

```ts
function createReactPanel<
  TComponentProps extends DevtoolsPanelProps,
  TCoreDevtoolsClass extends {
    mount: (el: HTMLElement, props: DevtoolsPanelProps) => void
    unmount: () => void
    update?: (props: DevtoolsPanelProps) => boolean | void
  },
>(CoreClass: new () => TCoreDevtoolsClass): readonly [Panel, NoOpPanel]
```

**Usage:**

```tsx
import {
  createReactPanel,
  type DevtoolsPanelProps,
} from '@tanstack/devtools-utils/react'

class MyDevtoolsCore {
  mount(el: HTMLElement, props: DevtoolsPanelProps) {
    // render your devtools UI into el
  }
  unmount() {
    // cleanup
  }
}

const [MyPanel, NoOpPanel] = createReactPanel(MyDevtoolsCore)

// Then use the panel component inside createReactPlugin:
const [MyPlugin, NoOpPlugin] = createReactPlugin({
  name: 'My Store',
  Component: MyPanel,
})
```

The returned `Panel` component:
- Creates a `div` with `height: 100%` and stores a ref to it.
- Instantiates `CoreClass` on mount and calls `core.mount(el, props)`.
- Calls `core.unmount()` on cleanup.
- Calls `core.update(props)` when a plugin prop value changes, so the mounted panel keeps its state. Cores built with `constructCoreClass` have this method. When the core has no `update` method, or `update` returns `false`, it unmounts the core and mounts a new one with the new props.

`NoOpPanel` renders an empty fragment and does nothing.

## Preact

### createPreactPlugin

Identical API to `createReactPlugin`, using Preact's JSX types. Import from `@tanstack/devtools-utils/preact`.

**Signature:**

```ts
type RenderedNode =
  | VNode<any>
  | Exclude<ComponentChild, object>
  | ReadonlyArray<RenderedNode>

function createPreactPlugin<
  TComponentProps extends object | undefined = DevtoolsPanelProps,
>(options: {
  name: string
  id?: string
  defaultOpen?: boolean
  Component: (props: TComponentProps) => RenderedNode
}): readonly [Plugin, NoOpPlugin]
```

**Usage:**

```tsx
import { createPreactPlugin } from '@tanstack/devtools-utils/preact'

const [MyPlugin, NoOpPlugin] = createPreactPlugin({
  name: 'My Store',
  id: 'my-store',
  Component: ({ theme }) => <MyStorePanel theme={theme} />,
})
```

`Component` can return any value Preact can render, such as `null` or a string. Other objects, such as a promise, are rejected, since Preact renders nothing for them.

The return value and behavior are the same as `createReactPlugin` -- a `[Plugin, NoOpPlugin]` tuple where `Plugin` renders your component and `NoOpPlugin` renders nothing. Both take the [custom props](#createreactplugin) of the component.

### createPreactPanel

Also available for Preact with the same class-based API as `createReactPanel`:

```ts
import { createPreactPanel } from '@tanstack/devtools-utils/preact'

const [MyPanel, NoOpPanel] = createPreactPanel(MyDevtoolsCore)
```

The Preact `Panel` mounts the core once. When a plugin prop value (such as `theme` or `devtoolsOpen`) changes, it calls `core.update(props)` so the panel keeps its state, and re-renders with equal values do nothing. If the core has no `update` method, or `update` returns `false`, it unmounts the core and mounts a new instance with the new props.

## Solid

### createSolidPlugin

Same option-object API as React and Preact, using Solid's JSX types. Import from `@tanstack/devtools-utils/solid`.

**Signature:**

```ts
function createSolidPlugin<
  TComponentProps extends object | undefined = DevtoolsPanelProps,
>(options: {
  name: string
  id?: string
  defaultOpen?: boolean
  Component: (props: TComponentProps) => JSX.Element
}): readonly [Plugin, NoOpPlugin]
```

**Usage:**

```tsx
import { createSolidPlugin } from '@tanstack/devtools-utils/solid'

const [MyPlugin, NoOpPlugin] = createSolidPlugin({
  name: 'My Store',
  id: 'my-store',
  Component: (props) => <MyStorePanel theme={props.theme} />,
})
```

`Plugin` and `NoOpPlugin` take the [custom props](#createreactplugin) of the component, as in React. `Plugin` merges them with the plugin props without reading them, so both stay reactive. Use a getter to pass a reactive value:

```tsx
interface MyStorePanelProps extends DevtoolsPanelProps {
  storeName: string
}

const [MyPlugin, NoOpPlugin] = createSolidPlugin({
  name: 'My Store',
  Component: (props: MyStorePanelProps) => (
    <MyStorePanel name={props.storeName} theme={props.theme} />
  ),
})

const [storeName, setStoreName] = createSignal('cart')

MyPlugin({
  get storeName() {
    return storeName()
  },
})
```

### createSolidPanel

Solid also provides a class-based panel factory. It creates the core instance once, mounts it in `onSettled`, and unmounts it from the cleanup that `onSettled` returns:

```ts
import { createSolidPanel } from '@tanstack/devtools-utils/solid'

const [MyPanel, NoOpPanel] = createSolidPanel(MyDevtoolsCore)
```

It passes the panel's props to `core.mount()` as they are. Under `@tanstack/solid-devtools` these props are reactive, so a core built with `constructCoreClass` follows theme and open state changes without being mounted again.

### constructCoreClass

`constructCoreClass` builds a class-based devtools core from a lazily imported Solid component. It returns the core class and a no-op class to use in production:

```ts
import { constructCoreClass } from '@tanstack/devtools-utils/solid'

const [MyDevtoolsCore, NoOpMyDevtoolsCore] = constructCoreClass(
  () => import('./MyDevtools'),
)
```

The core has three methods:

- `mount(el, props)` loads the component and renders it into `el`.
- `update(props)` passes new props to the rendered component without rendering it again, so the component keeps its state. If it's called while the component is still loading, the component renders with the latest props. It returns `false` when the core is not mounted, or its last mount or the component failed to load. Mount the core again to show the props.
- `unmount()` disposes the component.

The no-op class has the same methods, which do nothing.

## Vue

### createVuePlugin

The Vue factory takes the plugin metadata and a Vue component in an options object, like the other factories. It also accepts the `name` and the component as separate arguments.

**Signature:**

```ts
function createVuePlugin<TComponent extends Component>(options: {
  name: string
  id?: string
  defaultOpen?: boolean
  Component: TComponent
}): readonly [Plugin, NoOpPlugin]

function createVuePlugin<TComponent extends Component>(
  name: string,
  component: TComponent,
): readonly [Plugin, NoOpPlugin]
```

**Usage:**

```ts
import { createVuePlugin } from '@tanstack/devtools-utils/vue'
import MyStorePanel from './MyStorePanel.vue'

const [MyPlugin, NoOpPlugin] = createVuePlugin({
  name: 'My Store',
  id: 'my-store',
  defaultOpen: true,
  Component: MyStorePanel,
})

const plugins = [MyPlugin()]
```

When the plugin only needs a name, you can pass the two arguments instead. Use the options object to set `id` or `defaultOpen`:

```ts
const [MyPlugin, NoOpPlugin] = createVuePlugin('My Store', MyStorePanel)
```

The returned functions differ from the JSX-based variants:

- **`Plugin(props)`** -- returns the plugin metadata, `component`, and `props`, where `component` is your Vue component.
- **`NoOpPlugin(props)`** -- returns the same metadata and `props`, but `component` renders nothing.

Both have the same type and accept props that get forwarded to the component. The type of the props is inferred from the component:

- The component's own required props are required. If no prop is required, the argument can be left out, as in `MyPlugin()`.
- `theme`, `devtoolsOpen` and `visible` are optional when the component declares them, since `@tanstack/vue-devtools` already passes them. A value you pass overrides the one from the devtools, so `MyPlugin({ theme: 'dark' })` keeps the panel dark when the devtools theme changes. For the same reason, `undefined` is only accepted when the component accepts it.
- One of these props is required when its type does not accept every value the devtools pass, such as `theme: 'dark'`, so that it is always overridden.
- A component with a `devtoolsProps` prop, such as one created with `createVuePanel`, takes the props it expects there, with the same rules.

Both ways to call the factory follow these rules. With an explicit type argument, as in `createVuePlugin<Props>(...)`, the same rules apply to `Props`, except that a `devtoolsProps` prop is kept as it is.

### createVuePanel

For class-based devtools cores, Vue provides `createVuePanel`. It creates a Vue `defineComponent` that handles mounting and unmounting the core class:

```ts
import { createVuePanel } from '@tanstack/devtools-utils/vue'

const [MyPanel, NoOpPanel] = createVuePanel(MyDevtoolsCore)
```

The panel component accepts `devtoolsProps`, which it passes to both the core class constructor and `mount()`. It mounts the core instance into a `div` element on `onMounted` and calls `unmount()` on `onUnmounted`. When a value in `devtoolsProps` (such as `theme` or `devtoolsOpen`) changes, it passes the new props to the core's `update()`, so a core built with `constructCoreClass` keeps its state. It re-mounts the core with a new instance instead when the core has no `update()` method, `update()` returns `false`, or the last mount failed.

## Svelte

### createSveltePlugin

The Svelte factory takes the plugin metadata and Svelte component in a configuration object.

**Signature:**

```ts
function createSveltePlugin<TComponentProps extends Record<string, any>>(
  config: {
    name: string
    id?: string
    defaultOpen?: boolean
    Component: Component<TComponentProps>
  },
): readonly [Plugin, NoOpPlugin]
```

**Usage:**

```ts
import { createSveltePlugin } from '@tanstack/devtools-utils/svelte'
import MyStorePanel from './MyStorePanel.svelte'

const [MyPlugin, NoOpPlugin] = createSveltePlugin({
  Component: MyStorePanel,
  name: 'My Store',
  id: 'my-store',
  defaultOpen: true,
})
```

The returned functions:

- **`Plugin(props?)`** -- returns the plugin metadata, component, and forwarded props.
- **`NoOpPlugin(props?)`** -- preserves the plugin metadata and props but replaces the component with one that renders nothing visible.

Both have the same type and accept props that get forwarded to the component. The type of the props is inferred from the component:

- The component's own required props are required. If no prop is required, the argument can be left out, as in `MyPlugin()`.
- `theme`, `devtoolsOpen` and `visible` are optional when the component declares them, since `@tanstack/svelte-devtools` already passes them. A value you pass overrides the one from the devtools, so `MyPlugin({ theme: 'dark' })` keeps the panel dark when the devtools theme changes. For the same reason, `undefined` is only accepted when the component accepts it.
- One of these props is required when its type does not accept every value the devtools pass, such as `theme: 'dark'`, so that it is always overridden.

### createSveltePanel

For class-based devtools cores, Svelte provides `createSveltePanel`. It creates a wrapper that handles mounting and unmounting the core class:

```ts
import { createSveltePanel } from '@tanstack/devtools-utils/svelte'

const [MyPanel, NoOpPanel] = createSveltePanel(MyDevtoolsCore)
```

The panel constructs the core without arguments. It creates a `div` element, passes the complete `{ theme, devtoolsOpen, visible }` plugin props to `mount()`, and registers `unmount()` with Svelte's component cleanup lifecycle.

On the server, the panel renders an empty `div`, and the core is mounted into it after hydration. Rendering it on the server needs Svelte 5.39 or later.

When a plugin prop gets a new value, such as the theme or the open state, the panel passes the new props to the core's `update()` method, so the mounted panel keeps its state. Props with the same values do nothing. If the core has no `update()` method, or `update()` returns `false`, the panel unmounts the core and mounts a new one with the new props.

## Angular

### createAngularPlugin

The Angular factory takes the plugin metadata and what to render in an options object.

**Signature:**

```ts
function createAngularPlugin<
  T extends DevtoolsPluginProps,
  TRender = unknown,
>(options: {
  name: string
  id?: string
  defaultOpen?: boolean
  render: NonNullable<TanStackDevtoolsAngularPluginRender<T>> & TRender
}): readonly [Plugin, NoOpPlugin]
```

`render` is an Angular component class, or an arrow function that returns or loads one. It also accepts a panel created with `createAngularPanel`.

**Usage:**

```ts
import { createAngularPlugin } from '@tanstack/devtools-utils/angular'
import { MyStorePanelComponent } from './my-store-panel.component'

const [MyPlugin, NoOpPlugin] = createAngularPlugin({
  name: 'My Store',
  id: 'my-store',
  render: MyStorePanelComponent,
})
```

To load the component with a dynamic import, pass an `async` arrow function:

```ts
const [MyPlugin, NoOpPlugin] = createAngularPlugin({
  name: 'My Store',
  render: async () => {
    const { MyStorePanelComponent } = await import('./my-store-panel.component')
    return MyStorePanelComponent
  },
})
```

The returned functions:

- **`Plugin(inputs?)`** -- returns the plugin metadata, `render`, and `inputs`.
- **`NoOpPlugin(inputs?)`** -- returns the same metadata with `render: null`, which renders nothing. It ignores `inputs`.

Both have the same type and accept an `inputs` object, or a function that returns one and can read signals. The devtools pass the inputs of `Plugin` to what `render` provides. TypeScript infers them from the signal inputs of the component (`input()`, `input.required()` and `model()`), also when a function returns or loads it, and from a panel created with `createAngularPanel`:

```ts
import { Component, input } from '@angular/core'
import { createAngularPlugin } from '@tanstack/devtools-utils/angular'

@Component({
  selector: 'my-store-panel',
  template: '{{ label() }}',
})
export class MyStorePanelComponent {
  label = input('Store')
}

const [MyPlugin, NoOpPlugin] = createAngularPlugin({
  name: 'My Store',
  render: MyStorePanelComponent,
})

MyPlugin({ label: 'Cart' })
MyPlugin({ label: 1 }) // Error: `label` takes a string
MyPlugin({ title: 'Cart' }) // Error: the component has no `title`
```

The type of a component does not tell everything about its inputs:

- All inferred inputs are optional, since `input.required()` has the same type as `input()` with an initial value.
- An input with a `transform` takes the type of the value before the transform.
- An input with an `alias` is only known by the name of its property. The devtools accept that name as well as the alias. To pass the alias to `Plugin`, declare it in the type argument.
- An `@Input()` has the type of any other property, so it accepts any value. A component without a signal input accepts any inputs.
- The names of `protected` and `private` properties are not known, although they can be inputs. A component that has one only gets the types of its known inputs checked, and accepts any other name.

To require an input, or to type the ones that are not inferred, declare the inputs in the type argument. They then replace the inferred ones:

```ts
import { createAngularPlugin } from '@tanstack/devtools-utils/angular'
import type { DevtoolsPluginProps } from '@tanstack/devtools-utils/angular'
import { MyStorePanelComponent } from './my-store-panel.component'

interface MyStoreInputs extends DevtoolsPluginProps {
  label: string
}

const [MyPlugin, NoOpPlugin] = createAngularPlugin<MyStoreInputs>({
  name: 'My Store',
  render: MyStorePanelComponent,
})

const plugins = [MyPlugin({ label: 'Cart' })]
```

- The required inputs you declare are required. If no input is required, the argument can be left out, as in `MyPlugin()`.
- `theme`, `devtoolsOpen` and `visible` are optional, since `@tanstack/angular-devtools` already passes them. A value you pass overrides the one from the devtools, so `theme: 'dark'` keeps the panel dark when the devtools theme changes. For the same reason, `undefined` is only accepted when the declared type accepts it.
- One of these props is required when its type does not accept every value the devtools pass, such as `theme: 'dark'`, so that it is always overridden.
- With a type argument, inputs that are not declared are accepted without a type check.

### createAngularPanel

For class-based devtools cores, Angular provides `createAngularPanel`. It returns render functions for the Angular devtools that handle mounting and unmounting the core class:

```ts
import { createAngularPanel } from '@tanstack/devtools-utils/angular'

const [MyPanel, NoOpPanel] = createAngularPanel(MyDevtoolsCore)
```

The panel mounts the core instance into a `div` element with the plugin props, and calls `unmount()` when the devtools remove the panel. A lazily imported core class is mounted once it resolves. When a prop value such as `theme` or `devtoolsOpen` changes, the panel calls the core's `update(props)` (which cores built with `constructCoreClass` have), so the mounted core keeps its state. A core without `update`, or one whose `update` returns `false`, is unmounted and a new one is mounted with the new props. New props with the same values do neither.

## When to Use Factories vs Manual Plugin Objects

**Use the factories** when you are building a reusable library plugin that will be published as a package. The factories ensure:

- Consistent plugin object shape across frameworks.
- A matching `NoOpPlugin` variant for production tree-shaking.
- Correct typing without manual type annotations.

**Use manual plugin objects** when you are building a one-off internal devtools panel for your application. In that case, passing `name` and `render` directly to the devtools configuration is simpler and avoids the extra abstraction:

```tsx
// Manual approach -- fine for one-off panels
{
  name: 'App State',
  render: (el, theme) => <MyPanel theme={theme} />,
}
```

The factory approach becomes more valuable as you add `id`, `defaultOpen`, and need both a development and production variant of the same plugin.
