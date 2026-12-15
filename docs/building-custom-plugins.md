---
title: Building Custom Plugins
id: building-custom-plugins
---

You can build custom devtools plugins for any state management library, API client, or internal tool. A plugin consists of two parts:

1. **An EventClient** — sends and receives data between your application code and the devtools panel.
2. **A panel component** — displays the data inside the devtools UI.

```mermaid
graph LR
    subgraph app["Your Application"]
        lib["Library / State"]
    end
    subgraph ec["EventClient"]
        emit["emit()"]
        on["on()"]
    end
    subgraph dt["Devtools Panel"]
        panel["Panel Component"]
    end

    lib -- "State changes" --> emit
    emit -- "Events" --> panel
    panel -- "Commands" --> on
    on -- "Actions" --> lib
```

The EventClient is framework-agnostic. It works the same in React, Vue, Solid, Preact, or vanilla JavaScript. The panel component can be written in any framework supported by an adapter.

This guide walks through building a custom plugin from scratch using a "store inspector" as a running example.

## Step 1: Define Your Event Map

Start by creating a TypeScript type that maps event names to their payload types:

```ts
type StoreEvents = {
  'state-changed': { storeName: string; state: unknown; timestamp: number }
  'action-dispatched': { storeName: string; action: string; payload: unknown }
  'reset': void
}
```

Each key in the event map is just the event name (the suffix). Do **not** include the `pluginId` in the key — the `EventClient` prepends the `pluginId` automatically when emitting and listening. For example, if `pluginId` is `'store-inspector'` and the key is `'state-changed'`, the fully qualified event dispatched on the bus will be `'store-inspector:state-changed'`.

The value of each key is the payload type. Use `void` for events that carry no data.

## Step 2: Create an EventClient

Extend the base `EventClient` class with your event map:

```ts
import { EventClient } from '@tanstack/devtools-event-client'

class StoreInspectorClient extends EventClient<StoreEvents> {
  constructor() {
    super({ pluginId: 'store-inspector' })
  }
}

export const storeInspector = new StoreInspectorClient()
```

Install the event client package if you haven't already:

```bash
npm i @tanstack/devtools-event-client
```

The constructor accepts additional options beyond `pluginId`:

| Option             | Type      | Default | Description                                      |
| ------------------ | --------- | ------- | ------------------------------------------------ |
| `pluginId`         | `string`  | —       | Required. Identifies this plugin in the event system. |
| `debug`            | `boolean` | `false` | Enable verbose console logging.                  |
| `enabled`          | `boolean` | `true`  | Whether the client connects to the event bus.    |
| `reconnectEveryMs` | `number`  | `300`   | Interval (ms) between connection retry attempts. |

See the [Event System](./event-system) page for the full connection lifecycle details.

## Step 3: Emit Events From Your Code

Call `emit()` from your library code whenever something interesting happens. You pass only the **suffix** part of the event name — the `pluginId` is prepended automatically.

```ts
function dispatch(action, payload) {
  // Your library logic
  state = reducer(state, action, payload)

  // Emit to devtools
  storeInspector.emit('state-changed', {
    storeName: 'main',
    state,
    timestamp: Date.now(),
  })
  storeInspector.emit('action-dispatched', {
    storeName: 'main',
    action,
    payload,
  })
}
```

Common patterns for where to call `emit()`:

- **In state mutations** — emit the new state after every update (as shown above).
- **In observers or subscriptions** — if your library uses a subscriber/observer pattern, emit from the notification callback.
- **In middleware** — if your library supports middleware or interceptors, emit from a middleware layer so it works automatically for all operations.

If the devtools are not yet mounted when you emit, events are queued and flushed once the connection succeeds. If the connection never succeeds (e.g., devtools are not present), events are silently dropped after 5 retries. This means you can leave `emit()` calls in your library code without worrying about whether the devtools are active.

## Step 4: Build the Panel Component

Create a component that listens for events via `on()` and renders the data. Here is a React example:

```tsx
import { useState, useEffect } from 'react'
import { storeInspector } from './store-inspector-client'

function StoreInspectorPanel() {
  const [state, setState] = useState<Record<string, unknown>>({})
  const [actions, setActions] = useState<Array<{ action: string; payload: unknown }>>([])

  useEffect(() => {
    const cleanupState = storeInspector.on('state-changed', (e) => {
      setState(prev => ({ ...prev, [e.payload.storeName]: e.payload.state }))
    })
    const cleanupActions = storeInspector.on('action-dispatched', (e) => {
      setActions(prev => [...prev, { action: e.payload.action, payload: e.payload.payload }])
    })
    return () => { cleanupState(); cleanupActions() }
  }, [])

  return (
    <div>
      <h3>Current State</h3>
      <pre>{JSON.stringify(state, null, 2)}</pre>
      <h3>Action Log</h3>
      <ul>
        {actions.map((a, i) => <li key={i}>{a.action}: {JSON.stringify(a.payload)}</li>)}
      </ul>
    </div>
  )
}
```

Like `emit()`, the `on()` method takes only the suffix. The callback receives the full event object with a typed `payload` property. Each `on()` call returns a cleanup function that removes the listener.

> [!NOTE]
> When using plugin factories from `@tanstack/devtools-utils` (covered below), your panel component receives a `theme` prop (`'light' | 'dark'`) so you can adapt your UI to the current devtools theme.

### Build a Solid 2 panel

Use any control from `@tanstack/devtools-ui` on its own. For example, type a key in this filter. The text below it shows the value your plugin receives.

```tsx
import { createSignal } from 'solid-js'
import { PanelFilter, ThemeContextProvider } from '@tanstack/devtools-ui'

export function KeyFilter(props: { theme: 'light' | 'dark' }) {
  const [key, setKey] = createSignal('')
  return (
    <ThemeContextProvider theme={props.theme}>
      <PanelFilter label="Filter keys" value={key()} onChange={setKey} />
      <p>{key()}</p>
    </ThemeContextProvider>
  )
}
```

Give each separate Solid root its own `ThemeContextProvider`. Pass the current host theme through the adapter. See [architecture](./architecture#shared-panel-integration) for runtime and style requirements.

#### Query: filter a cache list and edit a value

1. Put the filter in `toolbar` and the cache rows in `list`. Keep the selected key in your plugin.
2. Select `todos` to open `details`. Edit the title and save it. The callback updates the sample data.

```tsx
import { createSignal } from 'solid-js'
import {
  JsonTree, ListDetailPanel, PanelFilter, PanelRow, ThemeContextProvider,
} from '@tanstack/devtools-ui'

export function CachePanel(props: { theme: 'light' | 'dark' }) {
  const [filter, setFilter] = createSignal('')
  const [selected, select] = createSignal('')
  const [title, setTitle] = createSignal('Buy milk')
  const visible = () => 'todos'.includes(filter())
  return (
    <ThemeContextProvider theme={props.theme}>
      <ListDetailPanel
        toolbar={<PanelFilter label="Filter keys" value={filter()} onChange={setFilter} />}
        list={visible() && (
          <PanelRow id="todos" label="todos" selected={selected() === 'todos'} onSelect={select} />
        )}
        details={visible() && selected() === 'todos' && (
          <JsonTree
            value={{ title: title() }}
            defaultExpansionDepth={1}
            onEdit={(path, next) => {
              if (path.length === 1 && path[0] === 'title' && typeof next === 'string') {
                setTitle(next)
              }
            }}
          />
        )}
      />
    </ThemeContextProvider>
  )
}
```

`JsonTree` is read-only by default. Each edit gives you a path and a new value. Keep the path segments intact. For example, `['items', 0, 'a.b']` points to the key `a.b` in the first item. Validate the value before you write it to the cache.

`JsonTree` checks for changes to the target before it calls `onEdit`. It rejects integers that would lose precision.

To discard stale drafts, combine the record's stable ID with a reactive revision in `editKey`. For example, change `todos:7` to `todos:8` when a refresh changes the same record. Increment the revision whenever an outside update makes a draft stale.

Solid can miss changes made in place to plain objects or side effects from reading a proxy. When you display the record, save its ID and the original title or revision. In `onEdit`, read the record from the cache again just before writing. Skip the write if the ID or the saved field no longer matches. If you `await` work, repeat the check after it finishes.

`JsonTree` searches large trees in batches. If paths remain, select **Continue search** to resume where the search stopped. **Show more** displays the next page of entries under an expanded node.

The default copy action rejects unsupported iterables without consuming them. To copy these values, pass a custom `serialize` function to `CopyButton`.

See the [Query panel example](https://github.com/TanStack/devtools/blob/main/examples/solid/devtools-ui/src/query-panel.tsx) for more rows and cache controls.

#### Router: inspect a route and its match

1. Put router state in `overview` and the route tree in `list`. Use `onToggle` to expand a branch and `onSelect` to select a route.
2. Select `/posts` to see its match in `details`. The search parameters stay visible in `auxiliary`.

```tsx
import { createSignal } from 'solid-js'
import { JsonTree, MultiColumnPanel, PanelRow, ThemeContextProvider } from '@tanstack/devtools-ui'

export function RoutesPanel(props: { theme: 'light' | 'dark' }) {
  const match = { id: 'posts-42', routeId: 'posts', status: 'success' }
  const [selected, select] = createSignal('')
  const [open, setOpen] = createSignal(true)
  return (
    <ThemeContextProvider theme={props.theme}>
      <MultiColumnPanel
        overview={<JsonTree label="Location" value="/posts?page=2" />}
        list={
          <PanelRow id="root" label="/" expanded={open()} onToggle={(_, next) => setOpen(next)}>
            <PanelRow id="posts" label="/posts" depth={1}
              selected={selected() === match.routeId} onSelect={select} />
          </PanelRow>
        }
        details={selected() === match.routeId && (
          <JsonTree label="Match" value={match} defaultExpansionDepth={1} />
        )}
        auxiliary={<JsonTree label="Search" value={{ page: 2 }} defaultExpansionDepth={1} />}
      />
    </ThemeContextProvider>
  )
}
```

Match IDs can differ from route IDs. Use the route ID to find its matches. When you list matches directly, select by match ID. See the [Router panel example](https://github.com/TanStack/devtools/blob/main/examples/solid/devtools-ui/src/router-panel.tsx) for both views.

## Step 5: Register the Plugin

Pass your plugin to the devtools component's `plugins` array:

```tsx
import { TanStackDevtools } from '@tanstack/react-devtools'
import { StoreInspectorPanel } from './StoreInspectorPanel'

function App() {
  return (
    <>
      {/* Your app */}
      <TanStackDevtools
        plugins={[
          {
            name: 'Store Inspector',
            render: <StoreInspectorPanel />,
          },
        ]}
      />
    </>
  )
}
```

The `name` is displayed as the tab title in the devtools sidebar. The `render` field accepts a JSX element (React, Preact) or a component reference (Vue, Solid), depending on your adapter.

You can also pass optional fields:

- **`id`** — A stable identifier for the plugin. If omitted, one is generated from the name.
- **`defaultOpen`** — Set to `true` to open the plugin's panel automatically on first load.

See the [Plugin Lifecycle](./plugin-lifecycle) page for the full plugin interface and mount sequence.

## Advanced: Bidirectional Communication

Plugins are not limited to one-way data display. You can also send commands from the devtools panel back to your application — for example, "reset state", "replay action", or "toggle feature flag". The same `EventClient` instance handles both directions: your app emits events that the panel listens to, and the panel emits events that your app listens to.

For a detailed walkthrough with examples, see the [Bidirectional Communication](./bidirectional-communication) guide.

## Advanced: Plugin Factories

The `@tanstack/devtools-utils` package provides factory functions that simplify plugin creation for each framework:

- `createReactPlugin()` — for React plugins
- `createSolidPlugin()` — for Solid plugins
- `createVuePlugin()` — for Vue plugins
- `createPreactPlugin()` — for Preact plugins

These factories handle the wiring between your component and the devtools container, pass the `theme` prop automatically, and return a `[Plugin, NoOpPlugin]` tuple so you can tree-shake the devtools out of production builds.

For usage details, see the [Using devtools-utils](./devtools-utils) guide.

## Publishing to the Marketplace

Once your plugin is working, you can share it with the community by publishing it to npm and submitting it to the TanStack Devtools Marketplace. The marketplace is a registry of third-party plugins that users can discover and install directly from the devtools UI.

For submission instructions and the registry format, see [Third-party Plugins](./third-party-plugins).

## Production builds

By default the **root import** of `@tanstack/devtools-event-client` no-ops
outside development. When your bundler sets `process.env.NODE_ENV` to anything
other than `'development'`, the real client is replaced by a no-op and
tree-shaken out of your production bundle:

```ts
// dev: real client — production: no-op (tree-shaken away)
import { EventClient } from '@tanstack/devtools-event-client'
```

If you are an open-source author who deliberately wants devtools events in
production, import the real client from the `/production` subpath instead. It is
never stripped:

```ts
// always the real client, in every environment
import { EventClient } from '@tanstack/devtools-event-client/production'
```

The public API is identical between the two imports — only the production
runtime behavior differs.
