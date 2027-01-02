---
title: Quick Start
id: quick-start
---

TanStack Devtools is a framework-agnostic devtool for managing and debugging devtools plugins across React, Preact, Solid, Vue, Svelte, and Angular. Pick your framework below to get started.

## React

Install the devtools and the Vite plugin:

```bash
npm install -D @tanstack/react-devtools @tanstack/devtools-vite
```

Add the `TanStackDevtools` component to the root of your application:

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { TanStackDevtools } from '@tanstack/react-devtools'

import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <TanStackDevtools />
  </StrictMode>,
)
```

Render `TanStackDevtools` inside the same providers as your app so plugins can read their context. For example, if you use TanStack Query, wrap both components in `QueryClientProvider` and reuse your app's query client.

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TanStackDevtools } from '@tanstack/react-devtools'
import { ReactQueryDevtoolsPanel } from '@tanstack/react-query-devtools'
import App from './App'

const queryClient = new QueryClient()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
      <TanStackDevtools
        plugins={[
          {
            name: 'TanStack Query',
            render: <ReactQueryDevtoolsPanel />,
          },
        ]}
      />
    </QueryClientProvider>
  </StrictMode>,
)
```

If the router panel is outside your router's context, pass your existing router instance to it with `<TanStackRouterDevtoolsPanel router={router} />`.

## Preact

Install the devtools and the Vite plugin:

```bash
npm install -D @tanstack/preact-devtools @tanstack/devtools-vite
```

Add the `TanStackDevtools` component using Preact's `render()` function:

```tsx
import { render } from 'preact'
import { TanStackDevtools } from '@tanstack/preact-devtools'

import App from './App'

render(
  <>
    <App />
    <TanStackDevtools />
  </>,
  document.getElementById('root')!,
)
```

Render `TanStackDevtools` inside the same providers as your app so plugins can read their context. Pass plugins via the `plugins` prop.

```tsx
import { render } from 'preact'
import { TanStackDevtools } from '@tanstack/preact-devtools'

import App from './App'

render(
  <>
    <App />
    <TanStackDevtools
      plugins={[
        {
          name: 'Your Plugin',
          render: <YourPluginComponent />,
        },
      ]}
    />
  </>,
  document.getElementById('root')!,
)
```

## Solid

`@tanstack/solid-devtools` works in Solid 1 (`solid-js` 1.9.13 or later) and Solid 2 apps. The example below uses Solid 2. In a Solid 1 app, import `render` from `solid-js/web`.

Install the devtools and the Vite plugin:

```bash
npm install -D @tanstack/solid-devtools @tanstack/devtools-vite
```

Add the `TanStackDevtools` component using Solid's `render(() => ...)` pattern:

```tsx
import { render } from '@solidjs/web'
import { TanStackDevtools } from '@tanstack/solid-devtools'

import App from './App'

render(() => (
  <>
    <App />
    <TanStackDevtools />
  </>
), document.getElementById('root')!)
```

Render `TanStackDevtools` inside the same providers as your app so plugins can read their context. For example, if you use TanStack Query, wrap both components in `QueryClientProvider` and reuse your app's query client.

```tsx
import { render } from '@solidjs/web'
import { QueryClient, QueryClientProvider } from '@tanstack/solid-query'
import { TanStackDevtools } from '@tanstack/solid-devtools'
import { SolidQueryDevtoolsPanel } from '@tanstack/solid-query-devtools'
import App from './App'

const queryClient = new QueryClient()

render(
  () => (
    <QueryClientProvider client={queryClient}>
      <App />
      <TanStackDevtools
        plugins={[
          {
            name: 'TanStack Query',
            render: <SolidQueryDevtoolsPanel />,
          },
        ]}
      />
    </QueryClientProvider>
  ),
  document.getElementById('root')!,
)
```

If the router panel is outside your router's context, pass your existing router instance to it with `<TanStackRouterDevtoolsPanel router={router} />`.

## Vue

Install the Vue devtools adapter:

```bash
npm install -D @tanstack/vue-devtools
```

> The Vite plugin (`@tanstack/devtools-vite`) is optional for Vue but recommended if you want features like enhanced console logs and go-to-source.

Add the `TanStackDevtools` component in your root template:

```vue
<script setup lang="ts">
import { TanStackDevtools } from '@tanstack/vue-devtools'
</script>

<template>
  <App />
  <TanStackDevtools />
</template>
```

To add plugins, define them as an array and pass them via the `:plugins` binding. Vue uses `component` instead of `render` in plugin definitions:

```vue
<script setup lang="ts">
import { TanStackDevtools } from '@tanstack/vue-devtools'
import type { TanStackDevtoolsVuePlugin } from '@tanstack/vue-devtools'
import { VueQueryDevtoolsPanel } from '@tanstack/vue-query-devtools'

const plugins: TanStackDevtoolsVuePlugin[] = [
  { name: 'Vue Query', component: VueQueryDevtoolsPanel },
]
</script>

<template>
  <App />
  <TanStackDevtools :plugins="plugins" />
</template>
```

## Svelte

Install the devtools:

```bash
npm install -D @tanstack/svelte-devtools
```

Add the `TanStackDevtools` component to the root of your application:

```svelte
<script lang="ts">
  import { TanStackDevtools } from '@tanstack/svelte-devtools'
</script>

<main>
  <!-- Your app content -->
</main>
<TanStackDevtools />
```

To add plugins, define them as an array and pass them via the `plugins` prop. Svelte uses `component` instead of `render` in plugin definitions:

```svelte
<script lang="ts">
  import { TanStackDevtools } from '@tanstack/svelte-devtools'
  import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query'
  import QueryDevtoolsPanel from './QueryDevtoolsPanel.svelte'
  import type { TanStackDevtoolsSveltePlugin } from '@tanstack/svelte-devtools'

  const queryClient = new QueryClient()

  const plugins: TanStackDevtoolsSveltePlugin[] = [
    {
      name: 'Svelte Query',
      component: QueryDevtoolsPanel,
      props: { client: queryClient },
    },
  ]
</script>

<QueryClientProvider client={queryClient}>
  <main>
    <!-- Your app content -->
  </main>
</QueryClientProvider>
<TanStackDevtools {plugins} />
```

`QueryDevtoolsPanel.svelte` is a local component that wraps the panel from `@tanstack/query-devtools`. See the [Svelte basic setup](./framework/svelte/basic-setup) for its code.

## Angular

Install the devtools:

```bash
npm install -D @tanstack/angular-devtools
```

Add the `TanStackDevtools` component to the root of your application:

```typescript
import { Component } from '@angular/core'
import { TanStackDevtools } from '@tanstack/angular-devtools'

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [TanStackDevtools],
  template: `
    <app-content />
    <tanstack-devtools />
  `,
})
export class AppComponent {}
```

To add plugins, define them as an array and pass them via the `[plugins]` input. In Angular, `render` takes a component class, or an arrow function that returns or loads one:

```typescript
import { Component } from '@angular/core'
import { TanStackDevtools } from '@tanstack/angular-devtools'
import { QueryDevtoolsPanel } from './query-devtools-panel'
import type { TanStackDevtoolsAngularPlugin } from '@tanstack/angular-devtools'

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [TanStackDevtools],
  template: `
    <app-content />
    <tanstack-devtools [plugins]="plugins" />
  `,
})
export class AppComponent {
  plugins: Array<TanStackDevtoolsAngularPlugin> = [
    { name: 'Angular Query', render: QueryDevtoolsPanel },
  ]
}
```

`QueryDevtoolsPanel` is a local component that renders the panel from `@tanstack/angular-query-devtools`. See the [Angular basic setup](./framework/angular/basic-setup) for its code.

## Vite Plugin

All frameworks benefit from the optional Vite plugin, which provides enhanced console logs, go-to-source, and a server event bus. Install it as a dev dependency:

```bash
npm install -D @tanstack/devtools-vite
```

Add it as the **first** plugin in your Vite config:

```ts
import { devtools } from '@tanstack/devtools-vite'

export default {
  plugins: [
    devtools(),
    // ... rest of your plugins here
  ],
}
```

For the full list of Vite plugin options, see the [Vite Plugin](./vite-plugin) documentation.
