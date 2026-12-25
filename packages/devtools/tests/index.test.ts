import { render } from '@solidjs/web'
import { createComponent } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DevtoolsProvider } from '../src/context/devtools-context'
import { PiPProvider } from '../src/context/pip-context'
import { TanStackDevtoolsCore } from '../src/core'
import DevTools from '../src/devtools'
import * as mountImpl from '../src/mount-impl'
import { TANSTACK_DEVTOOLS_SETTINGS } from '../src/utils/storage'
import type { TanStackDevtoolsConfig } from '../src/context/devtools-context'

const shellDisposers = new Map<HTMLElement, () => void>()
const mountShell = (config: Partial<TanStackDevtoolsConfig>) => {
  const host = document.body.appendChild(document.createElement('div'))
  const dispose = render(
    () =>
      createComponent(DevtoolsProvider, {
        plugins: [],
        config: config as TanStackDevtoolsConfig,
        get children() {
          return createComponent(PiPProvider, {
            get children() {
              return createComponent(DevTools, {})
            },
          })
        },
      }),
    host,
  )
  shellDisposers.set(host, dispose)
  return host
}
const disposeShell = (host: HTMLElement) => {
  shellDisposers.get(host)?.()
  shellDisposers.delete(host)
  host.remove()
}

describe('devtools', () => {
  beforeEach(() => {
    localStorage.clear()
    history.replaceState({}, '', '/')
    vi.stubGlobal(
      'ResizeObserver',
      class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
  })

  afterEach(() => {
    // The held-keys list is a singleton root, so a test that leaves a key down
    // (the open hotkey test) would arm the next one's inspect hotkey.
    window.dispatchEvent(new Event('blur'))
    for (const [host, dispose] of shellDisposers) {
      dispose()
      host.remove()
    }
    shellDisposers.clear()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  describe('devtools core boundaries', () => {
    it('preserves default and custom triggers', () => {
      const defaultHost = mountShell({})
      // The default trigger is the rainbow palm mark. The button's aria-label
      // carries the accessible name.
      const triggerSvg = document.querySelector(
        'button[aria-label="Open TanStack Devtools"] svg',
      )
      expect(triggerSvg).not.toBeNull()
      expect(triggerSvg?.querySelector('linearGradient')).not.toBeNull()
      disposeShell(defaultHost)
      const customTrigger = vi.fn<(element: HTMLElement) => void>((element) => {
        element.textContent = 'Custom trigger'
      })
      const customHost = mountShell({ customTrigger })
      expect(document.body).toHaveTextContent('Custom trigger')
      expect(customTrigger).toHaveBeenCalledTimes(1)
      disposeShell(customHost)
    })

    it('preserves URL gating and the configured open hotkey', () => {
      const blocked = mountShell({
        requireUrlFlag: true,
        urlFlag: 'tanstack-devtools',
      })
      expect(
        document.querySelector('[aria-label="Open TanStack Devtools"]'),
      ).toBeNull()
      disposeShell(blocked)
      history.replaceState({}, '', '/?tanstack-devtools')
      mountShell({
        requireUrlFlag: true,
        urlFlag: 'tanstack-devtools',
        openHotkey: ['Control', '~'],
      })
      expect(
        document.querySelector('[aria-label="Open TanStack Devtools"]'),
      ).not.toBeNull()
      document.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: '~',
          ctrlKey: true,
          bubbles: true,
        }),
      )
      expect(
        document.querySelector('[data-testid="tanstack-devtools-panel"]'),
      ).toHaveAttribute('data-open', 'true')
    })

    it('preserves copy-path source inspection', async () => {
      const writeText = vi
        .fn<Clipboard['writeText']>()
        .mockResolvedValue(undefined)
      vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
      const target = document.body.appendChild(document.createElement('button'))
      target.dataset.tsdSource = 'src/example.tsx:12:4'
      Object.defineProperty(document, 'elementFromPoint', {
        configurable: true,
        value: vi.fn<Document['elementFromPoint']>().mockReturnValue(target),
      })
      mountShell({ inspectHotkey: ['Shift'], sourceAction: 'copy-path' })
      document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Shift', bubbles: true }),
      )
      document.dispatchEvent(
        new MouseEvent('mousemove', { clientX: 4, clientY: 4, bubbles: true }),
      )
      document.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true }),
      )
      await Promise.resolve()
      expect(writeText).toHaveBeenCalledWith('src/example.tsx:12:4')
    })

    it('still disposes the shell when stopping the event bus throws', async () => {
      const dispose = vi.fn<() => void>()
      const mount = vi.spyOn(mountImpl, 'mountDevtools').mockReturnValue({
        dispose,
        eventBus: {
          stop: () => {
            throw new Error('stop failed')
          },
        },
      })
      const core = new TanStackDevtoolsCore({})
      core.mount(document.createElement('div'))
      await vi.waitFor(() => expect(mount).toHaveBeenCalledTimes(1))
      expect(() => core.unmount()).toThrow('stop failed')
      expect(dispose).toHaveBeenCalledTimes(1)
      expect(() => core.unmount()).toThrow('Devtools is not mounted')
    })

    it('allows a fresh mount when disposal throws', async () => {
      const stop = vi.fn<() => void>()
      const dispose = vi.fn<() => void>(() => {
        throw new Error('disposal failed')
      })
      const mount = vi.spyOn(mountImpl, 'mountDevtools').mockReturnValue({
        dispose,
        eventBus: { stop },
      })
      const core = new TanStackDevtoolsCore({})
      const host = document.createElement('div')
      core.mount(host)
      await vi.waitFor(() => expect(mount).toHaveBeenCalledTimes(1))
      expect(() => core.unmount()).toThrow('disposal failed')

      // Abort the next mount before it loads. It must not reuse the old shell.
      core.mount(host)
      core.unmount()
      expect(stop).toHaveBeenCalledTimes(1)
      expect(dispose).toHaveBeenCalledTimes(1)
    })

    it('aborts a pending dynamic mount and resets after repeated mount errors', async () => {
      // Spy on the live ESM export. Vitest 4's module runner does not apply
      // `vi.mock` to `import('./mount-impl')` inside core.ts, so a file-level
      // mock never sees those calls. A spy on the same module namespace does.
      const mockedMount = vi.spyOn(mountImpl, 'mountDevtools').mockReturnValue({
        dispose: vi.fn<() => void>(),
        eventBus: { stop: vi.fn<() => void>() },
      })
      const host = document.createElement('div')
      const aborted = new TanStackDevtoolsCore({})
      aborted.mount(host)
      aborted.unmount()
      await Promise.resolve()
      await Promise.resolve()
      expect(mockedMount).not.toHaveBeenCalled()

      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      mockedMount.mockImplementation(() => {
        throw new Error('render boom')
      })
      const failing = new TanStackDevtoolsCore({})
      failing.mount(host)
      await vi.waitFor(() => expect(mockedMount).toHaveBeenCalledTimes(1))
      failing.mount(host)
      await vi.waitFor(() => expect(mockedMount).toHaveBeenCalledTimes(2))
      expect(error).toHaveBeenCalledTimes(2)
      expect(() => failing.unmount()).toThrow('Devtools is not mounted')
    })
  })

  describe('TanStackDevtoolsCore.setConfig', () => {
    const plugin = { id: 'one', name: 'One', render: () => {} }

    const triggerSelector = 'button[aria-label="Open TanStack Devtools"]'
    // Unmounted in `afterEach` so a failing test does not leave its shell
    // listening to the next one.
    const mountedCores: Array<() => void> = []

    afterEach(() => {
      mountedCores.splice(0).forEach((cleanup) => cleanup())
    })

    it('keeps plugins and init keys out of the settings passed to mount', async () => {
      const mockedMount = vi.spyOn(mountImpl, 'mountDevtools').mockReturnValue({
        dispose: vi.fn<() => void>(),
        eventBus: { stop: vi.fn<() => void>() },
      })
      const core = new TanStackDevtoolsCore({
        config: { position: 'top-left' },
      })
      // Adapters pass the whole init object, often before the async mount lands.
      core.setConfig({
        config: { hideUntilHover: true },
        eventBusConfig: { debug: true },
        plugins: [plugin],
      })
      core.mount(document.createElement('div'))
      await vi.waitFor(() => expect(mockedMount).toHaveBeenCalledTimes(1))

      const options = mockedMount.mock.calls[0]![0]
      expect(options.config).not.toHaveProperty('plugins')
      expect(options.config).not.toHaveProperty('config')
      expect(options.config).not.toHaveProperty('eventBusConfig')
      expect(options.config).toMatchObject({
        position: 'top-left',
        hideUntilHover: true,
      })
      expect(options.plugins).toStrictEqual([plugin])
      core.unmount()
    })

    it('does not persist plugins into the stored settings', async () => {
      const core = new TanStackDevtoolsCore({})
      core.setConfig({ plugins: [plugin] })
      const host = document.body.appendChild(document.createElement('div'))
      core.mount(host)
      await vi.waitFor(() =>
        expect(
          document.querySelector('[aria-label="Open TanStack Devtools"]'),
        ).not.toBeNull(),
      )
      // Any settings write saves the whole settings object.
      document
        .querySelector<HTMLButtonElement>(
          '[aria-label="Open TanStack Devtools"]',
        )!
        .click()
      await vi.waitFor(() =>
        expect(localStorage.getItem(TANSTACK_DEVTOOLS_SETTINGS)).not.toBeNull(),
      )
      expect(
        JSON.parse(localStorage.getItem(TANSTACK_DEVTOOLS_SETTINGS)!),
      ).not.toHaveProperty('plugins')
      core.unmount()
      host.remove()
    })

    const mountCore = async (config: Partial<TanStackDevtoolsConfig>) => {
      const core = new TanStackDevtoolsCore({ config })
      const host = document.body.appendChild(document.createElement('div'))
      core.mount(host)
      mountedCores.push(() => {
        core.unmount()
        host.remove()
      })
      await vi.waitFor(() =>
        expect(document.querySelector(triggerSelector)).not.toBeNull(),
      )
      return { core }
    }
    // The default trigger is the rainbow palm mark.
    const defaultMark = () =>
      document.querySelector(`${triggerSelector} svg linearGradient`)

    it('swaps between the default and a custom trigger after mount', async () => {
      const customTrigger = vi.fn<(element: HTMLElement) => void>((element) => {
        element.textContent = 'Custom trigger'
      })
      const { core } = await mountCore({ customTrigger })
      expect(customTrigger).toHaveBeenCalledTimes(1)
      expect(defaultMark()).toBeNull()

      core.setConfig({ config: { customTrigger: undefined } })
      await vi.waitFor(() => expect(defaultMark()).not.toBeNull())
      expect(document.body).not.toHaveTextContent('Custom trigger')

      const nextTrigger = vi.fn<(element: HTMLElement) => void>((element) => {
        element.textContent = 'Next trigger'
      })
      core.setConfig({ config: { customTrigger: nextTrigger } })
      await vi.waitFor(() =>
        expect(nextTrigger).toHaveBeenCalledWith(
          expect.any(HTMLElement),
          expect.objectContaining({ theme: expect.any(String) }),
        ),
      )
      expect(document.querySelector(triggerSelector)).toHaveTextContent(
        'Next trigger',
      )
      expect(defaultMark()).toBeNull()
      expect(customTrigger).toHaveBeenCalledTimes(1)
    })

    it('gives a replacing custom trigger an empty container', async () => {
      const first = vi.fn<(element: HTMLElement) => void>((element) => {
        element.textContent = 'First trigger'
      })
      const { core } = await mountCore({ customTrigger: first })

      const second = vi.fn<(element: HTMLElement) => void>((element) => {
        element.append(document.createElement('span'))
        element.lastElementChild!.textContent = 'Second trigger'
      })
      core.setConfig({ config: { customTrigger: second } })
      await vi.waitFor(() => expect(second).toHaveBeenCalledTimes(1))
      const container = second.mock.calls[0]![0]
      expect(container.textContent).toBe('Second trigger')
      expect(document.querySelector(triggerSelector)).not.toHaveTextContent(
        'First trigger',
      )
    })

    it('keeps a custom trigger when a later config leaves it out', async () => {
      const customTrigger = vi.fn<(element: HTMLElement) => void>((element) => {
        element.textContent = 'Custom trigger'
      })
      const { core } = await mountCore({ customTrigger })

      core.setConfig({ config: { hideUntilHover: true } })
      await Promise.resolve()
      expect(defaultMark()).toBeNull()
      expect(document.querySelector(triggerSelector)).toHaveTextContent(
        'Custom trigger',
      )
    })

    it('uses the current openSourceUrl after mount', async () => {
      const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response())
      vi.stubGlobal('fetch', fetchMock)
      const target = document.body.appendChild(document.createElement('button'))
      target.dataset.tsdSource = 'src/example.tsx:12:4'
      Object.defineProperty(document, 'elementFromPoint', {
        configurable: true,
        value: vi.fn<Document['elementFromPoint']>().mockReturnValue(target),
      })
      const inspect = () => {
        document.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Shift', bubbles: true }),
        )
        document.dispatchEvent(
          new MouseEvent('mousemove', {
            clientX: 4,
            clientY: 4,
            bubbles: true,
          }),
        )
        document.dispatchEvent(
          new MouseEvent('click', { bubbles: true, cancelable: true }),
        )
        document.dispatchEvent(
          new KeyboardEvent('keyup', { key: 'Shift', bubbles: true }),
        )
      }
      const { core } = await mountCore({
        inspectHotkey: ['Shift'],
        sourceAction: 'ide-warp',
        openSourceUrl: (source) => `/first?at=${source}`,
      })

      inspect()
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
      expect(String(fetchMock.mock.calls[0]![0])).toBe(
        `${location.origin}/first?at=src/example.tsx:12:4`,
      )

      core.setConfig({
        config: { openSourceUrl: (source) => `/second?at=${source}` },
      })
      await Promise.resolve()
      inspect()
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
      expect(String(fetchMock.mock.calls[1]![0])).toBe(
        `${location.origin}/second?at=src/example.tsx:12:4`,
      )
      target.remove()
    })

    it('does not overwrite a persisted setting after mount', async () => {
      const { core } = await mountCore({ position: 'top-left' })

      core.setConfig({ config: { position: 'bottom-left' } })
      // Any settings write saves the whole settings object.
      document.querySelector<HTMLButtonElement>(triggerSelector)!.click()
      await vi.waitFor(() =>
        expect(localStorage.getItem(TANSTACK_DEVTOOLS_SETTINGS)).not.toBeNull(),
      )
      expect(
        JSON.parse(localStorage.getItem(TANSTACK_DEVTOOLS_SETTINGS)!),
      ).toMatchObject({ position: 'top-left' })
    })
  })
})
