// @vitest-environment node
import { render } from 'svelte/server'
import { describe, expect, it, vi } from 'vitest'
import packageJson from '../../package.json'
import { createSveltePanel } from '../../src/svelte/panel'
import PanelHost from './PanelHost.svelte'

describe('createSveltePanel on the server', () => {
  it('should render the empty host element without constructing the core', () => {
    const construct = vi.fn<() => void>()
    class Core {
      constructor() {
        construct()
      }
      mount() {}
      unmount() {}
    }
    const [Panel] = createSveltePanel(Core)

    const componentProps = { theme: 'dark', devtoolsOpen: true } as const

    expect(render(Panel, { props: componentProps }).body).toBe(
      '<!--[--><div style="height: 100%"></div><!--]-->',
    )
    // The hydration test in 'panel.test.ts' starts from this output
    expect(
      render(PanelHost, { props: { component: Panel, componentProps } }).body,
    ).toBe('<!--[--><!--[--><div style="height: 100%"></div><!--]--><!--]-->')
    expect(construct).not.toHaveBeenCalled()
  })

  it('should render nothing for the no-op panel', () => {
    class Core {
      mount() {}
      unmount() {}
    }
    const [, NoOpPanel] = createSveltePanel(Core)

    const { body } = render(NoOpPanel, {
      props: { theme: 'dark', devtoolsOpen: true },
    })

    expect(body).toBe('<!--[--><!--]-->')
  })

  // The first condition that applies is used, so the order matters as well.
  it('should export the server build under the conditions of the server build of svelte', () => {
    expect(
      Object.entries(packageJson.exports['./svelte'].import),
    ).toStrictEqual([
      ['types', './dist/svelte/esm/index.d.ts'],
      ['worker', './dist/svelte-server/esm/index.js'],
      ['browser', './dist/svelte/esm/index.js'],
      ['default', './dist/svelte-server/esm/index.js'],
    ])
  })
})
