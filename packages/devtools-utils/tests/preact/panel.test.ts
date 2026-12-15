import { h, render } from 'preact'
import { act } from 'preact/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { createPreactPanel } from '../../src/preact/panel'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

describe('createPreactPanel', () => {
  it('unmounts the core devtools when the panel unmounts', () => {
    const mount =
      vi.fn<(el: HTMLElement, props: TanStackDevtoolsPluginProps) => void>()
    const unmount = vi.fn<() => void>()
    const [Panel] = createPreactPanel(
      class {
        mount = mount
        unmount = unmount
      },
    )
    const host = document.createElement('div')

    act(() => render(h(Panel, { theme: 'dark', devtoolsOpen: true }), host))
    expect(mount).toHaveBeenCalledTimes(1)

    act(() => render(null, host))
    expect(unmount).toHaveBeenCalledTimes(1)
  })
})
