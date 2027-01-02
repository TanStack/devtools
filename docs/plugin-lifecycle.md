---
title: Plugin Lifecycle
id: plugin-lifecycle
---

Every TanStack Devtools plugin follows a well-defined lifecycle: it is registered, mounted into a DOM container, rendered when activated, and cleaned up when the devtools unmount. This page walks through each stage in detail.

## Plugin Interface

All plugins implement the `TanStackDevtoolsPlugin` interface, which is the low-level contract between a plugin and the devtools core. Framework adapters wrap this interface so you can work with familiar components, but under the hood every plugin is reduced to these fields:

```ts
interface TanStackDevtoolsPluginProps {
  theme: 'dark' | 'light'
  devtoolsOpen: boolean
  visible?: boolean
}

interface TanStackDevtoolsPlugin {
  id?: string
  name:
    | string
    | ((el: HTMLHeadingElement, props: TanStackDevtoolsPluginProps) => void)
  render: (el: HTMLDivElement, props: TanStackDevtoolsPluginProps) => void
  destroyTitle?: (heading: HTMLHeadingElement) => void
  destroy?: (pluginId: string) => void
  defaultOpen?: boolean
}
```

### `id` (optional)

Use a unique, nonempty string to identify the plugin. If you omit `id` or pass an empty string, the core generates an ID. For a string `name`, it lowercases the name, replaces each run of whitespace with a dash, and appends a dash and the plugin's zero-based index in `plugins`. For a function `name`, it uses the index alone as a string.

Give each plugin a stable `id` if you add, remove, or reorder plugins at runtime. When an open plugin's old ID disappears from the list, the core closes its pane, calls its `destroy` hook if provided, and removes the ID from the saved layout. If another plugin takes that ID, the pane can show the other plugin instead.

```ts
// Without ids, removing "Alpha" turns "Beta" from `beta-1` into `beta-0`,
// so an open "Beta" panel is closed and destroyed.
const withoutIds = [
  ...(showAlpha ? [{ name: 'Alpha', render: renderAlpha }] : []),
  { name: 'Beta', render: renderBeta },
]

// With ids, "Beta" keeps its id and stays open.
const withIds = [
  ...(showAlpha ? [{ id: 'alpha', name: 'Alpha', render: renderAlpha }] : []),
  { id: 'beta', name: 'Beta', render: renderBeta },
]
```

### `name` (required)

Displayed as the tab title in the sidebar. This can be:

- **A plain string** - rendered as text inside an `<h3>` element.
- **A function** - receives the heading element and the current `{ theme, devtoolsOpen }` props. You can render anything into the heading, such as an icon next to the name or a fully custom title. The heading uses the theme's text color by default, so set a color only when you want a different one.

```ts
// Simple string name
{ name: 'My Plugin', render: (el) => { /* ... */ } }

// Custom title via function
{
  name: (el, { theme }) => {
    el.innerHTML = `<span style="color: ${theme === 'dark' ? '#fff' : '#000'}">My Plugin</span>`
  },
  render: (el) => { /* ... */ }
}
```

### `destroyTitle` (optional)

The plugin strip calls `destroyTitle(heading)` when it removes a title, including when the plugin opens. Use the heading to release resources created by `name`. Theme changes can render the same heading again without calling this hook. The React, Preact, Solid, Vue, Svelte and Angular adapters automatically unmount component titles. If the hook throws synchronously, the strip logs the error and continues cleanup.

### `render` (required)

The main rendering function receives a `<div>` container element and the current `{ theme, devtoolsOpen, visible }` props. Your job is to render your plugin UI into this container using whatever approach you prefer - raw DOM manipulation, a framework portal, or anything else.

```ts
render: (el, { theme, devtoolsOpen }) => {
  el.innerHTML = `<div class="${theme}" data-open="${devtoolsOpen}">Hello from my plugin!</div>`
}
```

The `render` function is called:

1. When the plugin's tab is first activated (clicked or opened by default).
2. When the theme or devtools open state changes, so your UI can adapt.
3. When another tab in the plugin's group or another destination, such as Settings or the Marketplace, is shown, and when the plugin's pane is shown again.

`visible` is `false` while another tab in the same group is shown, and while the devtools show another destination, such as Settings or the Marketplace. The hidden pane stays mounted, so the plugin keeps its state. Use `visible` to stop work that only makes sense on screen, such as drawing on the host page. It does not reflect `devtoolsOpen`: a plugin whose tab is shown keeps `visible: true` while the devtools are closed, so check both. A `name` function does not receive `visible`, and a caller that does not know may leave it `undefined`, which means visible.

### `destroy` (optional)

Called when the plugin is removed from the active set (e.g., the user deactivates the tab), when an open plugin is removed from `plugins` while the devtools are running, or when the devtools unmount entirely. It receives the `pluginId` as its argument. Use this for cleanup - cancelling timers, closing WebSocket connections, removing event listeners, etc.

Most plugins don't need to implement `destroy` because framework adapters handle cleanup automatically. If a plugin's `destroy` hook throws synchronously, the workspace logs the error and continues removing the pane.

### `defaultOpen` (optional)

When set to `true`, the plugin's panel will open automatically when the devtools first load and no user preferences exist in localStorage. At most 3 plugins can be open simultaneously, so if more than 3 specify `defaultOpen: true`, only the first 3 are opened.

This setting does **not** override saved user preferences. Once a user has interacted with the devtools and their active-plugin selection is persisted, `defaultOpen` has no effect.

If only a single plugin is registered, it opens automatically regardless of `defaultOpen`.

## Mount Sequence

Here is what happens when you provide plugins to the devtools:

1. **Initialization** - `TanStackDevtoolsCore` is instantiated with a `plugins` array. Each plugin is assigned an `id` if one is not already provided.

2. **DOM containers are created** - The core's Solid-based UI creates two DOM elements per plugin:
   - A content container: `<div id="plugin-container-{pluginId}">` where the plugin renders its UI.
   - A title container: `<h3 id="plugin-title-container-{pluginId}">` where the plugin's name is rendered.

3. **Title rendering** - For each plugin, the core checks if `name` is a string or function. If it is a string, the text is set directly on the heading element. If it is a function, the function is called with the heading element and current plugin props.

4. **Plugin activation** - When the user clicks a plugin's tab (or the plugin is auto-opened via `defaultOpen`), the plugin is added to the `activePlugins` list. The core then calls `plugin.render(container, props)` with the content `<div>` and `{ theme, devtoolsOpen, visible }`.

5. **Rendering** - The container is a regular `<div>` element. Your plugin can render anything into it - DOM nodes, a framework component tree via portals, a canvas, an iframe, etc.

6. **Plugin prop changes** - When the theme, the devtools open state or the shown tab of the plugin's group changes, `render` is called again with the new props. Your plugin should update accordingly.

```mermaid
flowchart TD
    A["User opens devtools"] --> B["TanStackDevtoolsCore created<br/>with plugins array"]
    B --> C["Solid UI renders sidebar<br/>tabs and containers"]
    C --> D["&lt;h3 id='plugin-title-container-{id}'&gt;<br/>created per plugin"]
    C --> E["&lt;div id='plugin-container-{id}'&gt;<br/>created per active plugin"]
    D --> F["plugin.name<br/><i>string set or function called</i>"]
    E --> G["plugin.render(div, props)<br/><i>called with container + plugin props</i>"]
```

## Framework Adapter Pattern

You rarely interact with the raw `TanStackDevtoolsPlugin` interface directly. Instead, each framework adapter converts your familiar component model into the DOM-based plugin contract.

### React

The React adapter takes your JSX element and uses `createPortal` to render it into the plugin's container element:

```tsx
// What you write:
<TanStackDevtools
  plugins={[{
    name: 'My Plugin',
    render: <MyPluginComponent />,
  }]}
/>

// What happens internally:
// The adapter's render function calls:
//   createPortal(<MyPluginComponent />, containerElement)
```

Your React component runs in its normal React tree with full access to hooks, context, state management, etc. It just renders into a different DOM location via the portal.

### Preact

The Preact adapter takes your JSX element and renders it into the plugin's container element with Preact's `render`, wrapped in a small portal component that passes the surrounding context along:

```tsx
// What you write:
<TanStackDevtools
  plugins={[{
    name: 'My Plugin',
    render: <MyPluginComponent />,
  }]}
/>

// What happens internally:
// The adapter's portal component calls:
//   render(<MyPluginComponent />, containerElement)
```

Your Preact component can read the context providers of the app that renders `TanStackDevtools`, along with hooks and state management.

### Solid

The Solid adapter uses Solid's `<Portal>` component to mount your JSX into the container:

```tsx
// What you write:
<TanStackDevtools
  plugins={[{
    name: 'My Plugin',
    render: <MyPluginComponent />,
  }]}
/>

// What happens internally:
// The adapter wraps your component in:
//   <Portal mount={containerElement}>{yourComponent}</Portal>
```

Since the devtools core is itself built in Solid, this is the most native integration. Your component runs inside the same Solid reactive system as the devtools shell.

When `render` or `name` is a function, it receives the plugin props as reactive props: `{ theme, devtoolsOpen, visible }` for `render`, `{ theme, devtoolsOpen }` for `name`. When one of them changes, the adapter updates these props in place. It does not create your plugin again, so the plugin keeps its state. Read the props where Solid tracks them, such as `props.theme` in JSX or a `createMemo`. A component that destructures its props keeps the first values. A `render` function that reads a prop at its top level, for example `(el, { theme }) => …`, runs again when that prop changes. The adapter creates the plugin again only when its `render` or `name` changes, after the pane is destroyed, or on the next call after rendering the plugin throws. Each plugin renders inside its own error boundary, so an error in the plugin, including in one of its effects, is logged and doesn't stop the devtools from updating. After an update throws, the plugin shows its last content until the next call creates it again. On Solid 2, an error in the compute function of a `createEffect` is logged and skipped instead, so the plugin is not created again. That effect runs again only when one of its sources changes.

### Vue

The Vue adapter uses `<Teleport>` to render your Vue component into the container:

```vue
<!-- What you write: -->
<TanStackDevtools
  :plugins="[{
    name: 'My Plugin',
    component: MyPluginComponent,
    props: { someProp: 'value' },
  }]"
/>

<!-- What happens internally: -->
<!-- The adapter renders: -->
<Teleport :to="'#plugin-container-' + pluginId">
  <component :is="plugin.component" v-bind="plugin.props" :theme="theme" />
</Teleport>
```

Your Vue component receives the `theme` as a prop along with any other props you pass. It runs within the Vue app's reactivity system with full access to composition API, inject/provide, etc.

### Svelte

The Svelte adapter mounts the plugin component directly into the container and forwards the shared plugin props together with any plugin-specific props:

```svelte
<!-- What you write: -->
<script lang="ts">
  import { TanStackDevtools } from '@tanstack/svelte-devtools'
  import MyPluginComponent from './MyPluginComponent.svelte'

  const plugins = [
    {
      name: 'My Plugin',
      component: MyPluginComponent,
      props: { someProp: 'value' },
    },
  ]
</script>

<TanStackDevtools {plugins} />
```

Internally, the adapter mounts a Svelte host component into the plugin container with `{ theme, devtoolsOpen, visible, ...plugin.props }`. Repeated renders update that host's component and props, preserving the mounted plugin's state when its component identity is unchanged. The host is unmounted when the plugin is destroyed or the adapter shuts down, which runs the component's Svelte cleanup lifecycle.

### The Key Insight

```mermaid
graph LR
    subgraph fw["Your Framework Runtime"]
        comp["Your Plugin Component<br/><i>Full reactivity, hooks, signals</i>"]
    end
    subgraph core["Devtools Core (Solid.js)"]
        container["Plugin Container<br/>&lt;div id='plugin-container-{id}'&gt;"]
    end
    comp -- "Framework rendering API" --> container
```

Regardless of framework, your plugin component runs in its **normal framework context** with full reactivity, hooks, signals, lifecycle methods, and dependency injection. The adapter renders it into a DOM location owned by the devtools core. This means:

- React plugins can use `useState`, `useEffect`, `useContext`, and any React library.
- Solid plugins can use signals, stores, `createEffect`, and the full Solid API.
- Vue plugins can use `ref`, `computed`, `watch`, `inject`, and any Vue composable.
- Svelte plugins can use runes, context, lifecycle hooks, and any Svelte library.

The framework adapter handles all the wiring between your component and the devtools container.

## Plugin State

The devtools persist the active/visible plugin selection in `localStorage` under the key `tanstack_devtools_state`. This means that when a user opens specific plugin tabs, their selection survives page reloads.

Key behaviors:

- **Maximum 3 visible plugins** - At most 3 plugin panels can be displayed simultaneously. Activating a 4th plugin deactivates the earliest one.
- **`defaultOpen` vs. saved state** - If `defaultOpen: true` is set on a plugin and no saved state exists in localStorage, the plugin opens on first load. Once the user changes the selection, their preference takes precedence.
- **Single-plugin auto-open** - If only one plugin is registered, it opens automatically regardless of `defaultOpen` or saved state.
- **Stale plugin cleanup** - When the devtools load, any plugin IDs in the saved state that no longer match a registered plugin are automatically removed. The same happens while the devtools are running: when a plugin is removed from `plugins` (for example with `setConfig({ plugins })`), its pane is closed, `destroy` is called, and its ID is dropped from the saved state.

## Cleanup

When `TanStackDevtoolsCore.unmount()` is called - either explicitly or because the framework component unmounts - the following happens:

1. The Solid reactive system disposes of the entire devtools component tree.
2. For each active plugin that provides a `destroy` function, `destroy(pluginId)` is called.
3. All DOM containers created by the core are removed.

Framework adapters handle their own cleanup automatically:

- **React** unmounts the portal, which triggers the normal React cleanup cycle (`useEffect` cleanup functions, etc.).
- **Preact** renders `null` into the plugin's container, which triggers the normal Preact cleanup cycle (`useEffect` cleanup functions, etc.).
- **Vue** destroys the Teleport, which runs `onUnmounted` hooks in your component.
- **Solid** disposes of the Portal's reactive scope, running any `onCleanup` callbacks.
- **Svelte** calls `unmount()` for the mounted component, running its cleanup lifecycle.

React and Preact also implement `destroy` themselves, and call your own `destroy` if you provided one. When a plugin's pane closes, Preact unmounts that plugin's tree right away. React only queues the removal of the portal, so the tree unmounts in a later render and its cleanup may not have run yet when your `destroy` is called.

You typically do **not** need to implement `destroy` unless your plugin has manual subscriptions, timers, WebSocket connections, or other resources that aren't tied to your framework's lifecycle. If all your cleanup is handled by framework hooks (like `useEffect` cleanup in React or `onCleanup` in Solid), the adapter takes care of it for you.

## Config Updates After Mount

The devtools shell reads most `config` options once, and then persists them in `localStorage`, so changing them after mount has no effect. The exceptions are the function-valued `customTrigger` and `openSourceUrl`, which are never persisted. The framework adapters forward both to the core with `setConfig` after mount, so changing or removing either one updates the mounted shell. Changing `plugins` also updates a mounted shell. To remove all plugins, pass an empty array: in the Vue and Solid adapters, setting `plugins` to `undefined` leaves the existing plugins mounted. `eventBusConfig` is read only when the core is created.
