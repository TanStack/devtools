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

  it('updates the core in place when a prop value changes', () => {
    const mount =
      vi.fn<(el: HTMLElement, props: TanStackDevtoolsPluginProps) => void>()
    const unmount = vi.fn<() => void>()
    const update = vi.fn<(props: TanStackDevtoolsPluginProps) => boolean>(
      () => true,
    )
    const [Panel] = createPreactPanel(
      class {
        mount = mount
        unmount = unmount
        update = update
      },
    )
    const host = document.createElement('div')

    act(() => render(h(Panel, { theme: 'dark', devtoolsOpen: true }), host))
    expect(update).not.toHaveBeenCalled()

    act(() => render(h(Panel, { theme: 'light', devtoolsOpen: true }), host))

    expect(mount).toHaveBeenCalledTimes(1)
    expect(unmount).not.toHaveBeenCalled()
    expect(update).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledWith({ theme: 'light', devtoolsOpen: true })

    act(() => render(null, host))
    expect(unmount).toHaveBeenCalledTimes(1)
  })

  it('does not update the core when re-rendered with equal prop values', () => {
    const mount =
      vi.fn<(el: HTMLElement, props: TanStackDevtoolsPluginProps) => void>()
    const unmount = vi.fn<() => void>()
    const update = vi.fn<(props: TanStackDevtoolsPluginProps) => boolean>(
      () => true,
    )
    const [Panel] = createPreactPanel(
      class {
        mount = mount
        unmount = unmount
        update = update
      },
    )
    const host = document.createElement('div')

    act(() => render(h(Panel, { theme: 'dark', devtoolsOpen: true }), host))
    act(() => render(h(Panel, { theme: 'dark', devtoolsOpen: true }), host))

    expect(mount).toHaveBeenCalledTimes(1)
    expect(unmount).not.toHaveBeenCalled()
    expect(update).not.toHaveBeenCalled()
  })

  it('remounts a new core with the new props when update returns false', () => {
    const mount =
      vi.fn<(el: HTMLElement, props: TanStackDevtoolsPluginProps) => void>()
    const unmount = vi.fn<() => void>()
    const update = vi.fn<(props: TanStackDevtoolsPluginProps) => boolean>(
      () => false,
    )
    const instances: Array<object> = []
    const [Panel] = createPreactPanel(
      class {
        mount = mount
        unmount = unmount
        update = update
        constructor() {
          instances.push(this)
        }
      },
    )
    const host = document.createElement('div')

    act(() => render(h(Panel, { theme: 'dark', devtoolsOpen: true }), host))
    act(() => render(h(Panel, { theme: 'light', devtoolsOpen: true }), host))

    expect(update).toHaveBeenCalledTimes(1)
    expect(unmount).toHaveBeenCalledTimes(1)
    expect(mount).toHaveBeenCalledTimes(2)
    expect(instances).toHaveLength(2)
    expect(mount.mock.contexts[1]).toBe(instances[1])
    expect(mount.mock.calls[1]![1]).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })
    expect(unmount.mock.invocationCallOrder[0]).toBeLessThan(
      mount.mock.invocationCallOrder[1]!,
    )

    act(() => render(null, host))
    expect(unmount).toHaveBeenCalledTimes(2)
  })

  it('remounts a new core with the new props when the core has no update', () => {
    const mount =
      vi.fn<(el: HTMLElement, props: TanStackDevtoolsPluginProps) => void>()
    const unmount = vi.fn<() => void>()
    const instances: Array<object> = []
    const [Panel] = createPreactPanel(
      class {
        mount = mount
        unmount = unmount
        constructor() {
          instances.push(this)
        }
      },
    )
    const host = document.createElement('div')

    act(() => render(h(Panel, { theme: 'dark', devtoolsOpen: true }), host))
    act(() => render(h(Panel, { theme: 'light', devtoolsOpen: true }), host))

    expect(unmount).toHaveBeenCalledTimes(1)
    expect(mount).toHaveBeenCalledTimes(2)
    expect(instances).toHaveLength(2)
    expect(mount.mock.calls[1]![1]).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })
    expect(unmount.mock.invocationCallOrder[0]).toBeLessThan(
      mount.mock.invocationCallOrder[1]!,
    )

    act(() => render(null, host))
    expect(unmount).toHaveBeenCalledTimes(2)
  })

  it('does not unmount the old core again when the new core fails to construct', () => {
    const mount =
      vi.fn<(el: HTMLElement, props: TanStackDevtoolsPluginProps) => void>()
    const unmount = vi.fn<() => void>()
    let constructed = 0
    const [Panel] = createPreactPanel(
      class {
        mount = mount
        unmount = unmount
        constructor() {
          constructed++
          if (constructed > 1) throw new Error('construct failed')
        }
      },
    )
    const host = document.createElement('div')

    act(() => render(h(Panel, { theme: 'dark', devtoolsOpen: true }), host))
    expect(() =>
      act(() => render(h(Panel, { theme: 'light', devtoolsOpen: true }), host)),
    ).toThrow('construct failed')
    expect(unmount).toHaveBeenCalledTimes(1)

    act(() => render(null, host))
    expect(unmount).toHaveBeenCalledTimes(1)
    expect(mount).toHaveBeenCalledTimes(1)
  })
})
