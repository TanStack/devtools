---
title: Basic setup
id: basic-setup
---

TanStack Devtools provides you with an easy-to-use and modular client that allows you to compose multiple devtools into one easy-to-use panel.

## Setup

Install the [TanStack Devtools](https://www.npmjs.com/package/@tanstack/angular-devtools) library. This will install the devtools core as well as provide you with the Angular-specific adapter.

```bash
npm i -D @tanstack/angular-devtools
```

Next, in the root of your application, import the `TanStackDevtools` component from `@tanstack/angular-devtools` and add it to your template.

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
export class App {}
```

Import the desired devtools and provide them to the `TanStackDevtools` via the `[plugins]` input along with a label for the menu.

For example, to add the TanStack Query devtools, install `@tanstack/angular-query-devtools` next to `@tanstack/angular-query`. It has no panel component to import, so create one that calls `injectDevtoolsPanel` in its constructor. The panel uses the `QueryClient` that your application provides:

```bash
npm i -D @tanstack/angular-query-devtools
```

```typescript
// query-devtools-panel.ts
import { Component, ElementRef, inject, input } from '@angular/core'
import { injectDevtoolsPanel } from '@tanstack/angular-query-devtools/devtools-panel'

@Component({
  selector: 'query-devtools-panel',
  template: '',
  host: { style: 'display: block; height: 100%' },
})
export class QueryDevtoolsPanel {
  readonly #elementRef = inject<ElementRef<HTMLElement>>(ElementRef)

  // Passed by TanStack Devtools
  readonly theme = input<'light' | 'dark'>()

  constructor() {
    injectDevtoolsPanel(() => ({
      hostElement: this.#elementRef,
      theme: this.theme(),
    }))
  }
}
```

Then pass the component to the plugin's `render`:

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
    {
      name: 'Angular Query',
      render: QueryDevtoolsPanel,
    },
  ]
}
```

Finally, add any additional configuration you desire to the `TanStackDevtools`. More information can be found under the [TanStack Devtools Configuration](../../configuration) section.

A complete working example can be found in our [basic example](https://tanstack.com/devtools/latest/docs/framework/angular/examples/basic).
