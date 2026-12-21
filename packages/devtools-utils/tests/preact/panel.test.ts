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

  it('keeps the core mounted when re-rendered with equal prop values', () => {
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
    act(() => render(h(Panel, { theme: 'dark', devtoolsOpen: true }), host))

    expect(mount).toHaveBeenCalledTimes(1)
    expect(unmount).not.toHaveBeenCalled()

    act(() => render(null, host))
    expect(unmount).toHaveBeenCalledTimes(1)
  })

  it('remounts the core with the new props when a prop value changes', () => {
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
    act(() => render(h(Panel, { theme: 'light', devtoolsOpen: true }), host))

    expect(unmount).toHaveBeenCalledTimes(1)
    expect(mount).toHaveBeenCalledTimes(2)
    expect(mount.mock.calls[1]![1]).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })
    expect(unmount.mock.invocationCallOrder[0]).toBeLessThan(
      mount.mock.invocationCallOrder[1]!,
    )
  })
})
