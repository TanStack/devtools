---
title: TanStack Devtools Angular Adapter
id: adapter
---

The Angular adapter wraps `TanStackDevtoolsCore` in an Angular standalone component, using Angular's `createComponent` and `ApplicationRef.attachView` to dynamically render plugins into the correct DOM containers managed by the devtools shell.

## Installation

```sh
npm install -D @tanstack/angular-devtools
```

## Component Inputs

The `TanStackDevtools` (selector: `tanstack-devtools`) accepts the following signal-based inputs, defined by the `TanStackDevtoolsAngularInit` interface:

| Input | Type | Description |
| --- | --- | --- |
| `plugins` | `TanStackDevtoolsAngularPlugin[]` | Array of plugins to render inside the devtools panel. |
| `config` | `Partial<TanStackDevtoolsConfig>` | Configuration for the devtools shell. Sets the initial state on first load; afterwards settings are persisted in local storage. |
| `eventBusConfig` | `ClientEventBusConfig` | Configuration for the TanStack Devtools client event bus. |

## Plugin Type

Each plugin in the `plugins` array must conform to the `TanStackDevtoolsAngularPlugin` type:

```ts
type TanStackDevtoolsAngularPlugin = {
  id?: string
  render: TanStackDevtoolsAngularPluginRender
  name: string | Type<any>
  inputs?: Record<string, any> | (() => Record<string, any>)
  defaultOpen?: boolean
}
```

| Field         | Type | Description |
|---------------| --- | --- |
| `id`          | `string` (optional) | Unique identifier for the plugin. |
| `render`      | `TanStackDevtoolsAngularPluginRender` | The plugin panel content: an Angular component class, or an arrow function that returns one or loads it with a dynamic import. A plain `function` is treated as a component class. With `null`, the panel stays empty. |
| `name`        | `string \| Type<any>` | Display name for the tab title. Can be a plain string or an Angular component class for custom rendering. |
| `inputs`      | `Record<string, any> \| (() => Record<string, any>)` (optional) | Additional inputs passed via `setInput()` to the panel component, and to the title component if `name` is one. They override the plugin props of the same name (`theme`, `devtoolsOpen` and, for the panel only, `visible`), and inputs that a component does not declare are skipped. Can be an object, or a function that returns one and can read signals. The inputs are updated when those signals change. |
| `defaultOpen` | `boolean` (optional) | Whether this plugin tab should be open by default. |

### Inputs with an Alias

Pass an input that has an `alias` by its alias, as in a template, or by the name of its property:

```ts
@Component({
  selector: 'my-panel',
  template: '{{ label() }}',
})
export class MyPanel {
  label = input('', { alias: 'text' })
}

const plugins = [
  // `{ label: 'Hello' }` sets the same input.
  { name: 'My Plugin', render: MyPanel, inputs: { text: 'Hello' } },
]
```

- If `inputs` has both names, the alias is used.
- If the alias of one input is the name of another input's property, that name sets the input with the alias.
- The plugin props work the same way: `mode = input('', { alias: 'theme' })` receives `theme`, and both `{ theme: 'dark' }` and `{ mode: 'dark' }` override it.

## Key Differences from Other Frameworks

In the Angular adapter, the `render` field of a plugin takes an Angular component class, or an arrow function that returns or loads one, instead of a JSX element. Inputs are provided through the `inputs` field and bound to the component with `setInput()`, rather than being embedded directly in a JSX expression or passed via `v-bind`.

```typescript
import { Component } from '@angular/core'
import { TanStackDevtools } from '@tanstack/angular-devtools'
import { AngularQueryDevtoolsPanel } from '@tanstack/angular-query-devtools'

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [TanStackDevtools],
  template: `
    <tanstack-devtools [plugins]="plugins" />
  `,
})
export class App {
  plugins = [
    {
      name: 'Angular Query',
      render: AngularQueryDevtoolsPanel,
      inputs: { style: 'height: 100%' },
    },
  ]
}
```

## Exports

The `@tanstack/angular-devtools` package exports:

- **`TanStackDevtools`** -- The main Angular standalone component that renders the devtools panel.
- **`TanStackDevtoolsAngularPlugin`** (type) -- The type for plugin definitions.
- **`TanStackDevtoolsAngularInit`** (type) -- The inputs interface for the `TanStackDevtools` component.
- **`TanStackDevtoolsAngularPluginRender`** (type) -- The type of a plugin's `render` field.
- **`TanStackDevtoolsAngularPluginRenderFn`** (type) -- What a `render` function can return or load: a component class, a module with one as its default export, a `TanStackDevtoolsAngularFunctionalComponent`, or `null`.
- **`TanStackDevtoolsAngularFunctionalComponent`** (type) -- A function that renders a panel without an Angular component. It receives the inputs as a function and the host element to fill, and returns a cleanup function.
- **`TanStackDevtoolsAngularPluginInputs`** (type) -- The type of a plugin's `inputs` field.

The package depends on `@tanstack/devtools` (the core package), which provides `TanStackDevtoolsCore`, `TanStackDevtoolsConfig`, `ClientEventBusConfig`, and other core utilities.
