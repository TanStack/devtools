import { describe, expect, it } from 'vitest'
import { ROOT_ENTRY_PATTERNS, isRootEntry } from '../src/root-entry'

const matchesPattern = (code: string) =>
  ROOT_ENTRY_PATTERNS.some((pattern) => pattern.test(code))

describe('isRootEntry', () => {
  it.each([
    ['an SSR document', `const Doc = () => <html lang="en" />`],
    ['React createRoot', `createRoot(el).render(<App />)`],
    ['React hydrateRoot', `hydrateRoot(document, <App />)`],
    ['TanStack Start', `mount(() => <StartClient />, el)`],
    ['Preact render', `import { render } from 'preact'\nrender(<App />, el)`],
    [
      'Preact hydrate',
      `import { hydrate } from 'preact'\nhydrate(<App />, el)`,
    ],
    [
      'preact/compat',
      `import { render } from 'preact/compat'\nrender(<App />, el)`,
    ],
    [
      'preact-iso',
      `import { hydrate, prerender as ssr } from 'preact-iso'\nhydrate(<App />, el)`,
    ],
    [
      'Solid 1 render',
      `import { render } from 'solid-js/web'\nrender(() => <App />, el)`,
    ],
    [
      'Solid 2 render',
      `import { render } from '@solidjs/web'\nrender(() => <App />, el)`,
    ],
    [
      'Solid hydrate',
      `import { hydrate } from '@solidjs/web'\nhydrate(() => <App />, el)`,
    ],
    [
      'Svelte mount',
      `import { mount } from 'svelte'\nexport default mount(App, { target })`,
    ],
    [
      'Svelte hydrate',
      `import { hydrate } from "svelte";\nhydrate(App, { target });`,
    ],
    [
      'Vue createApp',
      `import { createApp } from 'vue'\ncreateApp(App).mount('#app')`,
    ],
    [
      'Vue createSSRApp',
      `import { createSSRApp } from 'vue'\nexport const app = createSSRApp(App)`,
    ],
    [
      'an import over several lines',
      `import {\n  createContext,\n  render,\n} from 'preact'\nrender(<App />, el)`,
    ],
    [
      'a renamed import',
      `import { render as start } from 'preact'\nstart(<App />, el)`,
    ],
    [
      'a default import next to the named one',
      `import preact, { render } from 'preact'\nrender(<App />, el)`,
    ],
    [
      'a namespace import',
      `import * as web from '@solidjs/web'\nweb.render(() => <App />, el)`,
    ],
    [
      'an import with comments',
      `import { render as start /* [ */ } from 'preact'\nstart(null, el)`,
    ],
    [
      'TypeScript that is not valid TSX',
      `import { mount } from 'svelte'\nmount(App, { target: <HTMLElement>el })`,
    ],
  ])('detects %s', (_, code) => {
    expect(isRootEntry(code)).toBe(true)
    expect(matchesPattern(code)).toBe(true)
  })

  it.each([
    ['a module without a framework', `export const add = (a, b) => a + b`],
    [
      'a Preact class component',
      `import { Component } from 'preact'\nclass A extends Component { render() { return null } }`,
    ],
    [
      'a Preact class component that exports render',
      `import { Component, render } from 'preact'\nexport { render }\nclass A extends Component { render() { return null } }`,
    ],
    [
      'a call in a comment',
      `import { createApp } from 'vue'\nexport { createApp } // createApp(App)`,
    ],
    [
      'a package named like an object property',
      `import { x } from 'constructor'\nimport { ref } from 'vue'\nx(ref)`,
    ],
    [
      'code that cannot be parsed',
      `import { createApp } from 'vue'\ncreateApp(`,
    ],
    [
      'render from another package',
      `import { h } from 'preact'\nimport { render } from '@testing-library/preact'\nrender(h('div'))`,
    ],
    [
      'a Vue composable',
      `import { ref } from 'vue'\nexport const useCount = () => ref(0)`,
    ],
    [
      'a Svelte module with onMount',
      `import { onMount } from 'svelte'\nonMount(() => {})`,
    ],
    [
      'a method with the same name',
      `import { mount } from 'svelte'\nexport { mount }\nplayer.mount(el)`,
    ],
    [
      'an import that is not called',
      `import { createApp } from 'vue'\nexport type Create = typeof createApp`,
    ],
    [
      'a Solid module that does not render',
      `import { Portal } from 'solid-js/web'\nexport const P = Portal`,
    ],
    [
      'a package with a similar name',
      `import { createApp } from 'vue-router'\ncreateApp(App)`,
    ],
  ])('ignores %s', (_, code) => {
    expect(isRootEntry(code)).toBe(false)
  })
})
