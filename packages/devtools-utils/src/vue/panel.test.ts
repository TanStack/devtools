import { describe, expect, it, vi } from 'vitest'
import { createApp, h } from 'vue'
import { createVuePanel } from './panel'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

describe('createVuePanel', () => {
  it('unmounts the core devtools when the panel unmounts', () => {
    const mount =
      vi.fn<(el: HTMLElement, props?: TanStackDevtoolsPluginProps) => void>()
    const unmount = vi.fn<() => void>()
    const [Panel] = createVuePanel(
      class {
        mount = mount
        unmount = unmount
      },
    )
    const host = document.createElement('div')

    const app = createApp({
      render: () =>
        h(Panel, { devtoolsProps: { theme: 'dark', devtoolsOpen: true } }),
    })
    app.mount(host)
    expect(mount).toHaveBeenCalledTimes(1)

    app.unmount()
    expect(unmount).toHaveBeenCalledTimes(1)
  })
})
