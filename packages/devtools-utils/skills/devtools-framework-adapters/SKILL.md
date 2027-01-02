---
name: devtools-framework-adapters
description: >
  Use devtools-utils factory functions to create per-framework plugin adapters.
  createReactPlugin/createSolidPlugin/createVuePlugin/createPreactPlugin,
  createReactPanel/createSolidPanel/createVuePanel/createPreactPanel.
  [Plugin, NoOpPlugin] tuple for tree-shaking. DevtoolsPanelProps (theme).
  Vue plugins use component and props, not render. Solid render must be function.
requires:
  - tanstack-devtools/plugin-panel
sources:
  - 'TanStack/devtools:docs/devtools-utils.md'
  - 'TanStack/devtools:packages/devtools-utils/src/react/plugin.tsx'
  - 'TanStack/devtools:packages/devtools-utils/src/vue/plugin.ts'
  - 'TanStack/devtools:packages/devtools-utils/src/solid/plugin.tsx'
  - 'TanStack/devtools:packages/devtools-utils/src/preact/plugin.tsx'
metadata:
  type: framework
  library: tanstack-devtools
  library_version: '0.10.12'
---

Use `@tanstack/devtools-utils` factory functions to create per-framework devtools plugin adapters. Each framework has a subpath export (`/react`, `/vue`, `/solid`, `/preact`) with two factories:

1. **`createXPlugin`** -- wraps a component into a `[Plugin, NoOpPlugin]` tuple for tree-shaking.
2. **`createXPanel`** -- wraps a class-based devtools core (`mount`/`unmount`) into a `[Panel, NoOpPanel]` component tuple.

## Key Source Files

- `packages/devtools-utils/src/react/plugin.tsx` -- createReactPlugin
- `packages/devtools-utils/src/react/panel.tsx` -- createReactPanel, DevtoolsPanelProps
- `packages/devtools-utils/src/vue/plugin.ts` -- createVuePlugin (options object or `(name, component)`)
- `packages/devtools-utils/src/vue/panel.ts` -- createVuePanel, DevtoolsPanelProps (includes 'system' theme)
- `packages/devtools-utils/src/solid/plugin.tsx` -- createSolidPlugin
- `packages/devtools-utils/src/solid/panel.tsx` -- createSolidPanel
- `packages/devtools-utils/src/solid/class.ts` -- constructCoreClass (Solid-specific)
- `packages/devtools-utils/src/preact/plugin.tsx` -- createPreactPlugin
- `packages/devtools-utils/src/preact/panel.tsx` -- createPreactPanel

## Shared Pattern

All four frameworks follow the same two-factory pattern:

### Plugin Factory

Every `createXPlugin` returns `readonly [Plugin, NoOpPlugin]`:

- **Plugin** -- returns a plugin object with metadata and a `render` function that renders your component.
- **NoOpPlugin** -- returns a plugin object with the same metadata but renders an empty fragment.

### Panel Factory

Every `createXPanel` returns `readonly [Panel, NoOpPanel]`:

- **Panel** -- a framework component that creates a `<div style="height:100%">`, instantiates the core class, calls `core.mount(el, theme)` on mount, and `core.unmount()` on cleanup.
- **NoOpPanel** -- renders an empty fragment.

### DevtoolsPanelProps

```ts
// React, Solid, Preact
interface DevtoolsPanelProps {
  theme?: 'light' | 'dark'
}
```

```ts
// Vue (note: includes 'system')
interface DevtoolsPanelProps {
  theme?: 'dark' | 'light' | 'system'
}
```

Import from the framework subpath that matches your adapter:

```ts
import type { DevtoolsPanelProps } from '@tanstack/devtools-utils/react'
// or '@tanstack/devtools-utils/preact'
// or '@tanstack/devtools-utils/solid'
// or '@tanstack/devtools-utils/vue'
```

## Primary Example (React)

```tsx
import { createReactPlugin } from '@tanstack/devtools-utils/react'

function MyStorePanel({ theme }: { theme?: 'light' | 'dark' }) {
  return <div className={theme}>My Store Devtools</div>
}

const [MyPlugin, NoOpPlugin] = createReactPlugin({
  name: 'My Store',
  id: 'my-store',
  defaultOpen: false,
  Component: MyStorePanel,
})

// Tree-shaking: use NoOp in production
const ActivePlugin =
  process.env.NODE_ENV === 'development' ? MyPlugin : NoOpPlugin
```

### With Class-Based Panel

```tsx
import {
  createReactPanel,
  createReactPlugin,
} from '@tanstack/devtools-utils/react'

class MyDevtoolsCore {
  mount(el: HTMLElement, theme: 'light' | 'dark') {
    /* render into el */
  }
  unmount() {
    /* cleanup */
  }
}

const [MyPanel, NoOpPanel] = createReactPanel(MyDevtoolsCore)

const [MyPlugin, NoOpPlugin] = createReactPlugin({
  name: 'My Store',
  Component: MyPanel,
})
```

## Framework API Differences

### React & Preact -- Options Object

```ts
declare function createReactPlugin<
  TComponentProps extends object | undefined = DevtoolsPanelProps,
>(options: {
  name: string
  id?: string
  defaultOpen?: boolean
  Component: (props: TComponentProps) => Exclude<ReactNode, Promise<unknown>>
}): readonly [Plugin, NoOpPlugin]
```

`createPreactPlugin` has the same signature with Preact's types. In both, `Component` can return any value the framework can render, such as `null` or a string, except a promise.

- `Component` receives the plugin props (`theme`, `devtoolsOpen`, `visible`), merged with the custom props passed to `Plugin`.
- `Plugin(props?)` returns `{ name, id?, defaultOpen?, render(el, pluginProps) }`. `NoOpPlugin` takes the same props and ignores them.
- The type of `props` is inferred from `Component`. Its custom props keep their types, and `Plugin()` without arguments is an error when one of them is required. The plugin props are optional and override the values from the devtools, but one that does not accept every value the devtools pass, such as `theme: 'dark'`, is required.
- Preact is identical to React but uses Preact JSX types and `preact/hooks`.

```tsx
const [MyPlugin, NoOpPlugin] = createReactPlugin({
  name: 'My Store',
  Component: ({
    storeName,
    theme,
  }: DevtoolsPanelProps & { storeName: string }) => (
    <div className={theme}>{storeName}</div>
  ),
})

MyPlugin({ storeName: 'cart' })
```

### Vue -- Options Object, Returns a Component Instead of `render`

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

- Takes the same options as React. It also accepts `(name, component)` as separate arguments, which cannot set `id` or `defaultOpen`.
- `Plugin(props)` returns `{ name, id?, defaultOpen?, component, props }`, not a `render` function. `@tanstack/vue-devtools` renders `component` with the plugin props (`theme`, `devtoolsOpen`, `visible`), merged with `props`.
- `NoOpPlugin(props)` returns the same metadata and `props` with a `component` that renders nothing.
- The type of `props` is inferred from the component. Its custom props keep their types, and `Plugin()` without arguments is an error when one of them is required. The plugin props that the component declares are optional and override the values from the devtools, but one that does not accept every value the devtools pass, such as `theme: 'dark'`, is required.
- Vue's `DevtoolsPanelProps.theme` also accepts `'system'`.

### Solid -- Same API as React, Different Internals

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

- Same options-object API as React.
- `Component` must be a Solid component function `(props: TComponentProps) => JSX.Element`.
- `Plugin(props?)` takes the custom props of `Component`, with the same types as in React. The render function combines them with the plugin props through Solid's `merge`, so both stay reactive. Pass a reactive value as a getter.
- Solid also exports `constructCoreClass` from `@tanstack/devtools-utils/solid/class` for building lazy-loaded devtools cores.

## Common Mistakes

### CRITICAL: Using React JSX Pattern in Vue Adapter

Vue takes a component reference in `Component`, NOT a `render` function or JSX. The key is `Component`, as in the other factories, although the returned plugin has `component`.

```ts
// WRONG -- there is no `render` option, so nothing is rendered
const [MyPlugin, NoOpPlugin] = createVuePlugin({
  name: 'My Plugin',
  render: () => h(MyPanel),
})
```

```ts
// CORRECT
const [MyPlugin, NoOpPlugin] = createVuePlugin({
  name: 'My Plugin',
  id: 'my-plugin',
  Component: MyPanel,
})

// ALSO CORRECT -- when only the name is needed
const [MyPlugin, NoOpPlugin] = createVuePlugin('My Plugin', MyPanel)
```

At call time, pass the custom props of the component, or nothing when no prop is required. Do not pass `theme` just to provide it. The devtools already do, and a passed value overrides theirs:

```ts
// WRONG -- the panel stays dark when the devtools theme changes, unless that is what you want
MyPlugin({ theme: 'dark' })
```

```ts
// CORRECT -- no prop is required
MyPlugin()

// CORRECT -- the component requires `storeName`
MyPlugin({ storeName: 'cart' })
```

### CRITICAL: Solid Render Prop Not Wrapped in Function

When using Solid components, `Component` must be a function reference, not raw JSX.

```tsx
// WRONG -- evaluates immediately, breaks Solid reactivity
createSolidPlugin({
  name: 'My Store',
  Component: <MyPanel />, // This is JSX.Element, not a component function
})

// CORRECT -- pass the component function itself
createSolidPlugin({
  name: 'My Store',
  Component: (props) => <MyPanel theme={props.theme} />,
})

// ALSO CORRECT -- pass the component reference directly
createSolidPlugin({
  name: 'My Store',
  Component: MyPanel,
})
```

### HIGH: Ignoring NoOp Variant for Production

The factory returns `[Plugin, NoOpPlugin]`. Both must be destructured and used for proper tree-shaking.

```tsx
// WRONG -- NoOp variant discarded, devtools code ships to production
const [MyPlugin] = createReactPlugin({ name: 'Store', Component: MyPanel })
```

```tsx
// CORRECT -- conditionally use NoOp in production
const [MyPlugin, NoOpPlugin] = createReactPlugin({
  name: 'Store',
  Component: MyPanel,
})
const ActivePlugin =
  process.env.NODE_ENV === 'development' ? MyPlugin : NoOpPlugin
```

### MEDIUM: Not Passing Theme Prop to Panel Component

`DevtoolsPanelProps` includes `theme`. The devtools shell passes it so panels can match light/dark mode. If your component ignores it, the panel will not adapt to theme changes.

```tsx
// WRONG -- theme is ignored
const Component = () => <div>My Panel</div>
```

```tsx
// CORRECT -- use theme for styling
const Component = ({ theme }: DevtoolsPanelProps) => (
  <div className={theme === 'dark' ? 'dark-mode' : 'light-mode'}>My Panel</div>
)
```

## Design Tension

The core architecture is framework-agnostic, but each framework has different idioms:

- React/Preact use an options object with `Component` as a JSX function component.
- Vue uses the same options with a Vue component, and returns `component` and `props` instead of a `render` function.
- Solid uses the same options API as React but with Solid's JSX and reactivity model.

Agents trained on React patterns may pass JSX or a `render` function to Vue. Always check the import path to determine what `Component` must be.

## Cross-References

- **devtools-plugin-panel** -- Build your panel component first, then wrap it with the appropriate framework adapter.
- **devtools-production** -- NoOp variants are the primary mechanism for stripping devtools from production bundles.

## Reference Files

- [React](references/react.md) -- Full React factory API and examples
- [Vue](references/vue.md) -- Full Vue factory API and examples
- [Solid](references/solid.md) -- Full Solid factory API and examples
- [Preact](references/preact.md) -- Full Preact factory API and examples
