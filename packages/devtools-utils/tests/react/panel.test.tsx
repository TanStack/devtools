import { StrictMode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { createReactPanel } from '../../src/react/panel'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

function createCore(update?: (props: TanStackDevtoolsPluginProps) => boolean) {
  const mount =
    vi.fn<(el: HTMLElement, props: TanStackDevtoolsPluginProps) => void>()
  const unmount = vi.fn<() => void>()
  const updateFn = vi.fn<(props: TanStackDevtoolsPluginProps) => boolean>(
    update ?? (() => true),
  )
  class Core {
    mount = mount
    unmount = unmount
    update = updateFn
  }
  return { Core, mount, unmount, update: updateFn }
}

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

  it('remounts the core with the new props when a value changes and the core has no update', () => {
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

  it('updates the core in place when a value changes', () => {
    const { Core, mount, unmount, update } = createCore()
    const [Panel] = createReactPanel(Core)
    const root = createRoot(document.createElement('div'))
    flushSync(() => root.render(<Panel theme="dark" devtoolsOpen />))
    expect(update).not.toHaveBeenCalled()
    flushSync(() => root.render(<Panel theme="light" devtoolsOpen />))
    expect(update).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledWith({ theme: 'light', devtoolsOpen: true })
    expect(mount).toHaveBeenCalledTimes(1)
    expect(unmount).not.toHaveBeenCalled()
    root.unmount()
    expect(unmount).toHaveBeenCalledTimes(1)
  })

  it('does not update the core when the props change identity but not value', () => {
    const { Core, mount, update } = createCore()
    const [Panel] = createReactPanel(Core)
    const root = createRoot(document.createElement('div'))
    flushSync(() => root.render(<Panel theme="dark" devtoolsOpen />))
    flushSync(() => root.render(<Panel theme="dark" devtoolsOpen />))
    expect(update).not.toHaveBeenCalled()
    expect(mount).toHaveBeenCalledTimes(1)
    root.unmount()
  })

  it('remounts the core with the new props when update returns false', () => {
    const { Core, mount, unmount, update } = createCore(() => false)
    const [Panel] = createReactPanel(Core)
    const root = createRoot(document.createElement('div'))
    flushSync(() => root.render(<Panel theme="dark" devtoolsOpen />))
    flushSync(() => root.render(<Panel theme="light" devtoolsOpen />))
    expect(update).toHaveBeenCalledTimes(1)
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

  it('updates the core mounted last under StrictMode', () => {
    const { Core, mount, unmount, update } = createCore()
    const [Panel] = createReactPanel(Core)
    const root = createRoot(document.createElement('div'))
    flushSync(() =>
      root.render(
        <StrictMode>
          <Panel theme="dark" devtoolsOpen />
        </StrictMode>,
      ),
    )
    const mounts = mount.mock.calls.length
    const unmounts = unmount.mock.calls.length
    expect(mounts - unmounts).toBe(1)
    flushSync(() =>
      root.render(
        <StrictMode>
          <Panel theme="light" devtoolsOpen />
        </StrictMode>,
      ),
    )
    expect(update).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledWith({ theme: 'light', devtoolsOpen: true })
    expect(update.mock.contexts[0]).toBe(mount.mock.contexts.at(-1))
    expect(mount).toHaveBeenCalledTimes(mounts)
    expect(unmount).toHaveBeenCalledTimes(unmounts)
    root.unmount()
    expect(unmount).toHaveBeenCalledTimes(mounts)
  })
})
