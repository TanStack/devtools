import { describe, expect, it, vi } from 'vitest'
import { createApp, h } from 'vue'
import { createVuePanel } from './panel'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

describe('createVuePanel', () => {
  it('mounts the core devtools with the devtools props', () => {
    const mount =
      vi.fn<(el: HTMLElement, props?: TanStackDevtoolsPluginProps) => void>()
    const [Panel] = createVuePanel(
      class {
        mount = mount
        unmount() {}
      },
    )
    const host = document.createElement('div')
    const devtoolsProps = { theme: 'dark' as const, devtoolsOpen: true }

    const app = createApp({
      render: () => h(Panel, { devtoolsProps }),
    })
    app.mount(host)

    expect(mount).toHaveBeenCalledWith(
      expect.any(HTMLDivElement),
      devtoolsProps,
    )

    app.unmount()
  })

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

  it('unmounts a core devtools class that uses private fields', () => {
    const unmount = vi.fn<(el: HTMLElement | null) => void>()
    const [Panel] = createVuePanel(
      class {
        #el: HTMLElement | null = null
        mount(el: HTMLElement) {
          this.#el = el
        }
        unmount() {
          unmount(this.#el)
        }
      },
    )
    const host = document.createElement('div')

    const app = createApp({
      render: () =>
        h(Panel, { devtoolsProps: { theme: 'dark', devtoolsOpen: true } }),
    })
    app.mount(host)

    app.unmount()
    expect(unmount).toHaveBeenCalledTimes(1)
    expect(unmount).toHaveBeenCalledWith(expect.any(HTMLDivElement))
  })
})
