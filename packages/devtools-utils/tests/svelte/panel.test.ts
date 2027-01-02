import { flushSync, hydrate, mount as mountComponent, unmount } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSveltePanel } from '../../src/svelte/panel'
import PanelHost from './PanelHost.svelte'
import type { DevtoolsPanelProps } from '../../src/svelte/panel'

// Minimal stand-in for a class-based devtools core.
function makeCoreClass() {
  const coreMount =
    vi.fn<(el: HTMLElement, props: DevtoolsPanelProps) => void>()
  const coreUnmount = vi.fn<() => void>()
  const construct = vi.fn<(...args: Array<unknown>) => void>()
  class Core {
    mount = coreMount
    unmount = coreUnmount
    constructor(...args: Array<unknown>) {
      construct(...args)
    }
  }
  return { Core, construct, coreMount, coreUnmount }
}

// Stand-in for a core built with `constructCoreClass`, which can take new
// props in place through `update`.
function makeUpdatableCoreClass(result = true) {
  const base = makeCoreClass()
  const coreUpdate = vi.fn<(props: DevtoolsPanelProps) => boolean>(() => result)
  class Core extends base.Core {
    update = coreUpdate
  }
  return { ...base, Core, coreUpdate }
}

describe('createSveltePanel', () => {
  beforeEach(() => {
    document.body.replaceChildren()
  })

  it('returns a [Panel, NoOpPanel] tuple of component functions', () => {
    const { Core } = makeCoreClass()
    const [Panel, NoOpPanel] = createSveltePanel(Core as any)
    expect(Panel).toBeTypeOf('function')
    expect(NoOpPanel).toBeTypeOf('function')
  })

  describe('Panel', () => {
    it('should construct the core, mount it with plugin props, and tear it down', () => {
      const { Core, construct, coreMount, coreUnmount } = makeCoreClass()
      const [Panel] = createSveltePanel(Core as any)

      const props = {
        theme: 'dark' as const,
        devtoolsOpen: true,
      }
      const component = mountComponent(Panel, {
        target: document.body,
        props,
      })
      flushSync()

      expect(construct).toHaveBeenCalledTimes(1)
      expect(construct).toHaveBeenCalledWith()
      expect(coreMount).toHaveBeenCalledTimes(1)
      const call = coreMount.mock.calls[0]!
      const mountedEl = call[0]
      expect(mountedEl).toBeInstanceOf(HTMLElement)
      expect(mountedEl.parentElement).toBe(document.body)
      expect(call[1]).toStrictEqual(props)

      unmount(component)

      expect(coreUnmount).toHaveBeenCalledTimes(1)
      expect(mountedEl.parentElement).toBeNull()
    })

    it('should update the core in place with the new props when they change', () => {
      const { Core, construct, coreMount, coreUnmount, coreUpdate } =
        makeUpdatableCoreClass()
      const [Panel] = createSveltePanel(Core as any)

      const host = mountComponent(PanelHost, {
        target: document.body,
        props: {
          component: Panel,
          componentProps: { theme: 'dark', devtoolsOpen: true },
        },
      })
      flushSync()

      expect(construct).toHaveBeenCalledTimes(1)
      expect(coreMount).toHaveBeenCalledTimes(1)
      expect(coreMount.mock.calls[0]![1]).toStrictEqual({
        theme: 'dark',
        devtoolsOpen: true,
      })
      expect(coreUpdate).not.toHaveBeenCalled()

      flushSync(() => host.update({ theme: 'light', devtoolsOpen: false }))

      expect(coreUpdate).toHaveBeenCalledTimes(1)
      expect(coreUpdate).toHaveBeenCalledWith({
        theme: 'light',
        devtoolsOpen: false,
      })
      expect(coreUpdate.mock.contexts[0]).toBe(coreMount.mock.contexts[0])
      expect(construct).toHaveBeenCalledTimes(1)
      expect(coreMount).toHaveBeenCalledTimes(1)
      expect(coreUnmount).not.toHaveBeenCalled()

      unmount(host)

      expect(coreUnmount).toHaveBeenCalledTimes(1)
      expect(coreUpdate).toHaveBeenCalledTimes(1)
    })

    it('should mount the core once into the server-rendered element and update it in place', () => {
      const { Core, construct, coreMount, coreUnmount, coreUpdate } =
        makeUpdatableCoreClass()
      const [Panel] = createSveltePanel(Core as any)
      // The output that 'server.test.ts' expects
      document.body.innerHTML =
        '<!--[--><!--[--><div style="height: 100%"></div><!--]--><!--]-->'
      const hostEl = document.body.querySelector('div')
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

      const host = hydrate(PanelHost, {
        target: document.body,
        props: {
          component: Panel,
          componentProps: { theme: 'dark', devtoolsOpen: true },
        },
      })
      flushSync()

      expect(warn).not.toHaveBeenCalled()
      expect(document.body.querySelectorAll('div')).toHaveLength(1)
      expect(construct).toHaveBeenCalledTimes(1)
      expect(coreMount).toHaveBeenCalledTimes(1)
      expect(coreMount.mock.calls[0]![0]).toBe(hostEl)

      flushSync(() => host.update({ theme: 'light', devtoolsOpen: true }))

      expect(coreUpdate).toHaveBeenCalledTimes(1)
      expect(coreUpdate).toHaveBeenCalledWith({
        theme: 'light',
        devtoolsOpen: true,
      })
      expect(construct).toHaveBeenCalledTimes(1)
      expect(coreUnmount).not.toHaveBeenCalled()

      warn.mockRestore()
      unmount(host)
    })

    it('should not update the core when the props change identity but not value', () => {
      const { Core, coreMount, coreUnmount, coreUpdate } =
        makeUpdatableCoreClass()
      const [Panel] = createSveltePanel(Core as any)
      const onSelect = () => {}

      const host = mountComponent(PanelHost, {
        target: document.body,
        props: {
          component: Panel,
          componentProps: { theme: 'dark', devtoolsOpen: true, onSelect },
        },
      })
      flushSync()

      flushSync(() =>
        host.update({ theme: 'dark', devtoolsOpen: true, onSelect }),
      )

      expect(coreUpdate).not.toHaveBeenCalled()
      expect(coreMount).toHaveBeenCalledTimes(1)
      expect(coreUnmount).not.toHaveBeenCalled()

      unmount(host)
    })

    it('should remount the core with the new props when its update returns false', () => {
      const { Core, construct, coreMount, coreUnmount, coreUpdate } =
        makeUpdatableCoreClass(false)
      const [Panel] = createSveltePanel(Core as any)

      const host = mountComponent(PanelHost, {
        target: document.body,
        props: {
          component: Panel,
          componentProps: { theme: 'dark', devtoolsOpen: true },
        },
      })
      flushSync()

      flushSync(() => host.update({ theme: 'light', devtoolsOpen: true }))

      expect(coreUpdate).toHaveBeenCalledTimes(1)
      expect(coreUpdate).toHaveBeenCalledWith({
        theme: 'light',
        devtoolsOpen: true,
      })
      expect(coreUnmount).toHaveBeenCalledTimes(1)
      expect(construct).toHaveBeenCalledTimes(2)
      expect(coreMount).toHaveBeenCalledTimes(2)
      expect(coreMount.mock.calls[1]![1]).toStrictEqual({
        theme: 'light',
        devtoolsOpen: true,
      })
      expect(coreMount.mock.contexts[1]).not.toBe(coreMount.mock.contexts[0])
      expect(coreUnmount.mock.contexts[0]).toBe(coreMount.mock.contexts[0])
      expect(coreUpdate.mock.invocationCallOrder[0]).toBeLessThan(
        coreUnmount.mock.invocationCallOrder[0]!,
      )
      expect(coreUnmount.mock.invocationCallOrder[0]).toBeLessThan(
        coreMount.mock.invocationCallOrder[1]!,
      )

      unmount(host)

      expect(coreUnmount).toHaveBeenCalledTimes(2)
      expect(coreUnmount.mock.contexts[1]).toBe(coreMount.mock.contexts[1])
    })

    it('should unmount the previous core only once when the core that replaces it fails to construct', () => {
      const { Core, construct, coreMount, coreUnmount, coreUpdate } =
        makeUpdatableCoreClass(false)
      const [Panel] = createSveltePanel(Core as any)

      const host = mountComponent(PanelHost, {
        target: document.body,
        props: {
          component: Panel,
          componentProps: { theme: 'dark', devtoolsOpen: true },
        },
      })
      flushSync()

      construct.mockImplementationOnce(() => {
        throw new Error('construct failed')
      })

      expect(() =>
        flushSync(() => host.update({ theme: 'light', devtoolsOpen: true })),
      ).toThrow('construct failed')
      expect(coreUpdate).toHaveBeenCalledTimes(1)
      expect(construct).toHaveBeenCalledTimes(2)
      expect(coreMount).toHaveBeenCalledTimes(1)
      expect(coreUnmount).toHaveBeenCalledTimes(1)

      unmount(host)

      expect(coreUnmount).toHaveBeenCalledTimes(1)
    })

    it('should remount the core with the new props when it has no update', () => {
      const { Core, construct, coreMount, coreUnmount } = makeCoreClass()
      const [Panel] = createSveltePanel(Core as any)

      const host = mountComponent(PanelHost, {
        target: document.body,
        props: {
          component: Panel,
          componentProps: { theme: 'dark', devtoolsOpen: true },
        },
      })
      flushSync()

      expect(construct).toHaveBeenCalledTimes(1)
      expect(coreMount).toHaveBeenCalledTimes(1)
      expect(coreMount.mock.calls[0]![1]).toStrictEqual({
        theme: 'dark',
        devtoolsOpen: true,
      })

      flushSync(() => host.update({ theme: 'light', devtoolsOpen: false }))

      expect(coreUnmount).toHaveBeenCalledTimes(1)
      expect(construct).toHaveBeenCalledTimes(2)
      expect(coreMount).toHaveBeenCalledTimes(2)
      expect(coreMount.mock.calls[1]![1]).toStrictEqual({
        theme: 'light',
        devtoolsOpen: false,
      })
      expect(coreMount.mock.calls[1]![0]).toBe(coreMount.mock.calls[0]![0])
      // The first instance is torn down before a new one is mounted.
      expect(coreUnmount.mock.contexts[0]).toBe(coreMount.mock.contexts[0])
      expect(coreMount.mock.contexts[1]).not.toBe(coreMount.mock.contexts[0])
      expect(coreUnmount.mock.invocationCallOrder[0]).toBeLessThan(
        coreMount.mock.invocationCallOrder[1]!,
      )

      unmount(host)

      expect(coreUnmount).toHaveBeenCalledTimes(2)
    })

    it('should keep the core mounted when the props change identity but not value', () => {
      const { Core, construct, coreMount, coreUnmount } = makeCoreClass()
      const [Panel] = createSveltePanel(Core as any)
      const onSelect = () => {}

      const host = mountComponent(PanelHost, {
        target: document.body,
        props: {
          component: Panel,
          componentProps: { theme: 'dark', devtoolsOpen: true, onSelect },
        },
      })
      flushSync()

      flushSync(() =>
        host.update({ theme: 'dark', devtoolsOpen: true, onSelect }),
      )

      expect(construct).toHaveBeenCalledTimes(1)
      expect(coreMount).toHaveBeenCalledTimes(1)
      expect(coreUnmount).not.toHaveBeenCalled()

      unmount(host)

      expect(coreUnmount).toHaveBeenCalledTimes(1)
    })
  })

  describe('NoOpPanel', () => {
    it('should never construct or mount the core class', () => {
      const { Core, construct, coreMount } = makeCoreClass()
      const [, NoOpPanel] = createSveltePanel(Core as any)
      const component = mountComponent(NoOpPanel, {
        target: document.body,
        props: { theme: 'dark', devtoolsOpen: true },
      })
      flushSync()

      expect(construct).not.toHaveBeenCalled()
      expect(coreMount).not.toHaveBeenCalled()

      unmount(component)
      expect(document.body.children).toHaveLength(0)
    })
  })
})
