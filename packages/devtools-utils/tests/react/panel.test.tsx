import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { createReactPanel } from '../../src/react/panel'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

describe('createReactPanel', () => {
  it('unmounts the core after React detaches the panel ref', () => {
    const mount =
      vi.fn<(el: HTMLElement, props: TanStackDevtoolsPluginProps) => void>()
    const unmount = vi.fn<() => void>()
    const [Panel] = createReactPanel(
      class {
        mount = mount
        unmount = unmount
      },
    )
    const root = createRoot(document.createElement('div'))
    flushSync(() => root.render(<Panel theme="dark" devtoolsOpen />))
    expect(mount).toHaveBeenCalledTimes(1)
    root.unmount()
    expect(unmount).toHaveBeenCalledTimes(1)
  })

  it('keeps the core mounted when the props change identity but not value', () => {
    const mount =
      vi.fn<(el: HTMLElement, props: TanStackDevtoolsPluginProps) => void>()
    const unmount = vi.fn<() => void>()
    const [Panel] = createReactPanel(
      class {
        mount = mount
        unmount = unmount
      },
    )
    const root = createRoot(document.createElement('div'))
    flushSync(() => root.render(<Panel theme="dark" devtoolsOpen />))
    flushSync(() => root.render(<Panel theme="dark" devtoolsOpen />))
    expect(mount).toHaveBeenCalledTimes(1)
    expect(unmount).not.toHaveBeenCalled()
    root.unmount()
    expect(unmount).toHaveBeenCalledTimes(1)
  })

  it('remounts the core with the new props when a value changes', () => {
    const mount =
      vi.fn<(el: HTMLElement, props: TanStackDevtoolsPluginProps) => void>()
    const unmount = vi.fn<() => void>()
    const [Panel] = createReactPanel(
      class {
        mount = mount
        unmount = unmount
      },
    )
    const root = createRoot(document.createElement('div'))
    flushSync(() => root.render(<Panel theme="dark" devtoolsOpen />))
    flushSync(() => root.render(<Panel theme="light" devtoolsOpen />))
    expect(unmount).toHaveBeenCalledTimes(1)
    expect(mount).toHaveBeenCalledTimes(2)
    expect(mount.mock.calls[1]![1]).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })
    expect(unmount.mock.invocationCallOrder[0]).toBeLessThan(
      mount.mock.invocationCallOrder[1]!,
    )
    root.unmount()
    expect(unmount).toHaveBeenCalledTimes(2)
  })
})
