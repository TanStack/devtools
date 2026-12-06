import { TanStackDevtoolsCore } from '@tanstack/devtools'
import { createContext, render } from 'preact'
import { useContext, useEffect, useLayoutEffect, useState } from 'preact/hooks'
import { act } from 'preact/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TanStackDevtools } from '../src/devtools'
import type {
  TanStackDevtoolsConfig,
  TanStackDevtoolsPlugin,
} from '@tanstack/devtools'

// The real core does a full Solid mount. The adapter only needs these methods.
vi.mock('@tanstack/devtools', () => ({
  PLUGIN_CONTAINER_ID: 'plugin-container',
  TanStackDevtoolsCore: vi.fn(
    class {
      mount = vi.fn()
      unmount = vi.fn()
      setConfig = vi.fn()
    },
  ),
}))

const CoreMock = vi.mocked(TanStackDevtoolsCore)

const props = { theme: 'dark' as const, devtoolsOpen: true }

const getCorePlugins = () =>
  (CoreMock.mock.calls[0]![0] as { plugins: Array<TanStackDevtoolsPlugin> })
    .plugins

const AppContext = createContext('default')

function Consumer() {
  return <span data-testid="value">{useContext(AppContext)}</span>
}

describe('TanStackDevtools (Preact adapter)', () => {
  const host = document.createElement('div')

  afterEach(() => {
    act(() => {
      render(null, host)
    })
    document.body.innerHTML = ''
    CoreMock.mockClear()
  })

  it('renders plugins with the context of the app', () => {
    let setValue: (value: string) => void = () => {}

    function App() {
      const [value, set] = useState('from app')
      setValue = set
      return (
        <AppContext.Provider value={value}>
          <TanStackDevtools
            plugins={[{ id: 'p', name: 'P', render: <Consumer /> }]}
          />
        </AppContext.Provider>
      )
    }

    act(() => {
      render(<App />, host)
    })

    const { plugins } = CoreMock.mock.calls[0]![0] as {
      plugins: Array<TanStackDevtoolsPlugin>
    }
    // The adapter only portals into containers it can find by id.
    const container = document.createElement('div')
    container.id = 'p'
    document.body.appendChild(container)

    act(() => {
      plugins[0]!.render(container, { theme: 'dark', devtoolsOpen: true })
    })
    expect(container.textContent).toBe('from app')

    act(() => {
      setValue('updated')
    })
    expect(container.textContent).toBe('updated')

    act(() => {
      render(null, host)
    })
    expect(container.textContent).toBe('')
  })

  describe('destroy', () => {
    // The shell renders each plugin into a pane with this id.
    const createPane = (pluginId: string) => {
      const el = document.createElement('div')
      el.id = `plugin-container-${pluginId}`
      document.body.appendChild(el)
      return el
    }

    it('unmounts the plugin when the shell destroys its pane and calls the plugin destroy', () => {
      const cleanup = vi.fn<() => void>()
      const destroy = vi.fn<(pluginId: string) => void>()
      function Plugin() {
        useEffect(() => cleanup, [])
        return <span>plugin</span>
      }

      act(() => {
        render(
          <TanStackDevtools
            plugins={[{ id: 'p', name: 'P', render: <Plugin />, destroy }]}
          />,
          host,
        )
      })
      const [plugin] = getCorePlugins()
      const pane = createPane('p')

      act(() => {
        plugin!.render(pane, props)
      })
      expect(pane.textContent).toBe('plugin')

      // What the shell does when a pane closes: destroy, then detach.
      act(() => {
        plugin!.destroy!('p')
        pane.remove()
      })

      expect(cleanup).toHaveBeenCalledTimes(1)
      expect(pane.textContent).toBe('')
      expect(destroy).toHaveBeenCalledExactlyOnceWith('p')
    })

    it('unmounts the plugin before the shell detaches its pane', () => {
      // Preact defers passive (`useEffect`) cleanups past paint even on
      // unmount, so the synchronous part is the DOM and layout cleanups.
      const cleanup = vi.fn<() => void>()
      const destroy = vi.fn<(pluginId: string) => void>()
      function Plugin() {
        useLayoutEffect(() => cleanup, [])
        return <span>plugin</span>
      }

      act(() => {
        render(
          <TanStackDevtools
            plugins={[{ id: 'p', name: 'P', render: <Plugin />, destroy }]}
          />,
          host,
        )
      })
      const [plugin] = getCorePlugins()
      const pane = createPane('p')

      act(() => {
        plugin!.render(pane, props)
      })

      act(() => {
        plugin!.destroy!('p')
        // The shell detaches the pane right after `destroy` returns.
        expect(pane.textContent).toBe('')
        expect(cleanup).toHaveBeenCalledTimes(1)
        pane.remove()
      })

      expect(cleanup).toHaveBeenCalledTimes(1)
      expect(cleanup.mock.invocationCallOrder[0]).toBeLessThan(
        destroy.mock.invocationCallOrder[0]!,
      )
    })

    it('keeps other plugins mounted when one plugin is destroyed', () => {
      const cleanup = vi.fn<() => void>()
      function Plugin() {
        useEffect(() => cleanup, [])
        return <span>q</span>
      }

      act(() => {
        render(
          <TanStackDevtools
            plugins={[
              { id: 'p', name: 'P', render: <span>p</span> },
              { id: 'q', name: 'Q', render: <Plugin /> },
            ]}
          />,
          host,
        )
      })
      const [pluginP, pluginQ] = getCorePlugins()
      const paneQ = createPane('q')

      act(() => {
        pluginP!.render(createPane('p'), props)
        pluginQ!.render(paneQ, props)
      })

      act(() => {
        pluginP!.destroy!('p')
      })

      expect(cleanup).not.toHaveBeenCalled()
      expect(paneQ.textContent).toBe('q')
    })

    it('renders the plugin once into a new pane with the same id after destroy', () => {
      act(() => {
        render(
          <TanStackDevtools
            plugins={[{ id: 'p', name: 'P', render: <span>plugin</span> }]}
          />,
          host,
        )
      })
      const [plugin] = getCorePlugins()
      const first = createPane('p')

      act(() => {
        plugin!.render(first, props)
      })
      act(() => {
        plugin!.destroy!('p')
        first.remove()
      })

      const second = createPane('p')
      act(() => {
        plugin!.render(second, props)
      })

      expect(first.textContent).toBe('')
      expect(second.textContent).toBe('plugin')
      expect(document.querySelectorAll('span')).toHaveLength(1)
    })
  })

  it('renders the current custom trigger when it changes after the core called it', () => {
    act(() => {
      render(
        <TanStackDevtools
          config={{ customTrigger: <button>before</button> }}
        />,
        host,
      )
    })

    const { config } = CoreMock.mock.calls[0]![0] as {
      config: TanStackDevtoolsConfig
    }
    const triggerEl = document.createElement('div')
    document.body.appendChild(triggerEl)

    act(() => {
      config.customTrigger!(triggerEl, { theme: 'dark' })
    })
    expect(triggerEl.textContent).toBe('before')

    act(() => {
      render(
        <TanStackDevtools config={{ customTrigger: <button>after</button> }} />,
        host,
      )
    })
    expect(triggerEl.textContent).toBe('after')
  })

  it('stops rendering the custom trigger when it is removed after the core called it', () => {
    act(() => {
      render(
        <TanStackDevtools
          config={{ customTrigger: <button>initial</button> }}
        />,
        host,
      )
    })

    const { config } = CoreMock.mock.calls[0]![0] as {
      config: TanStackDevtoolsConfig
    }
    const triggerEl = document.createElement('div')
    document.body.appendChild(triggerEl)

    act(() => {
      config.customTrigger!(triggerEl, { theme: 'dark' })
    })
    expect(triggerEl.textContent).toBe('initial')

    act(() => {
      render(<TanStackDevtools config={{}} />, host)
    })
    expect(triggerEl.textContent).toBe('')
  })

  describe('live config', () => {
    const getSetConfig = () =>
      vi.mocked(
        (CoreMock.mock.instances[0] as unknown as TanStackDevtoolsCore)
          .setConfig,
      )
    const getLiveConfigCalls = () =>
      getSetConfig()
        .mock.calls.map(([init]) => init)
        .filter((init) => init.config)

    it('passes the trigger wrapper and clears it with an explicit key when `customTrigger` is removed', () => {
      act(() => {
        render(
          <TanStackDevtools config={{ customTrigger: <button>t</button> }} />,
          host,
        )
      })
      const { config } = CoreMock.mock.calls[0]![0] as {
        config: TanStackDevtoolsConfig
      }
      const wrapper = config.customTrigger
      expect(wrapper).toBeTypeOf('function')
      getSetConfig().mockClear()

      act(() => {
        render(<TanStackDevtools config={{}} />, host)
      })

      expect(getLiveConfigCalls()).toStrictEqual([
        { config: { customTrigger: undefined, openSourceUrl: undefined } },
      ])

      getSetConfig().mockClear()
      act(() => {
        render(
          <TanStackDevtools config={{ customTrigger: <button>t</button> }} />,
          host,
        )
      })

      expect(getLiveConfigCalls()).toStrictEqual([
        { config: { customTrigger: wrapper, openSourceUrl: undefined } },
      ])
    })

    it('keeps passing `openSourceUrl` when only `customTrigger` is removed', () => {
      const openSourceUrl = (source: string) => source

      act(() => {
        render(
          <TanStackDevtools
            config={{ customTrigger: <button>t</button>, openSourceUrl }}
          />,
          host,
        )
      })
      getSetConfig().mockClear()

      act(() => {
        render(<TanStackDevtools config={{ openSourceUrl }} />, host)
      })

      expect(getSetConfig()).toHaveBeenCalledTimes(1)
      expect(getLiveConfigCalls()).toStrictEqual([
        { config: { customTrigger: undefined, openSourceUrl } },
      ])
    })

    it('passes the trigger wrapper when `customTrigger` is added after mount', () => {
      act(() => {
        render(<TanStackDevtools />, host)
      })
      const { config } = CoreMock.mock.calls[0]![0] as {
        config: TanStackDevtoolsConfig
      }
      expect(config.customTrigger).toBeUndefined()
      getSetConfig().mockClear()

      act(() => {
        render(
          <TanStackDevtools config={{ customTrigger: <button>t</button> }} />,
          host,
        )
      })

      const calls = getLiveConfigCalls()
      expect(calls).toHaveLength(1)
      expect(calls[0]!.config).toStrictEqual({
        customTrigger: expect.any(Function),
        openSourceUrl: undefined,
      })

      const triggerEl = document.createElement('div')
      document.body.appendChild(triggerEl)
      act(() => {
        calls[0]!.config!.customTrigger!(triggerEl, { theme: 'dark' })
      })
      expect(triggerEl.textContent).toBe('t')
    })

    it('does not call `setConfig` again when only the trigger element changes', () => {
      act(() => {
        render(
          <TanStackDevtools config={{ customTrigger: <button>a</button> }} />,
          host,
        )
      })
      getSetConfig().mockClear()

      act(() => {
        render(
          <TanStackDevtools config={{ customTrigger: <button>b</button> }} />,
          host,
        )
      })

      expect(getLiveConfigCalls()).toStrictEqual([])
    })

    it('passes the new `openSourceUrl` when it is swapped', () => {
      const first = (source: string) => `/first?at=${source}`
      const second = (source: string) => `/second?at=${source}`

      act(() => {
        render(<TanStackDevtools config={{ openSourceUrl: first }} />, host)
      })
      getSetConfig().mockClear()

      act(() => {
        render(<TanStackDevtools config={{ openSourceUrl: second }} />, host)
      })

      expect(getLiveConfigCalls()).toStrictEqual([
        { config: { customTrigger: undefined, openSourceUrl: second } },
      ])

      getSetConfig().mockClear()
      act(() => {
        render(<TanStackDevtools config={{}} />, host)
      })

      expect(getLiveConfigCalls()).toStrictEqual([
        { config: { customTrigger: undefined, openSourceUrl: undefined } },
      ])
    })

    it('does not pass persisted settings', () => {
      act(() => {
        render(
          <TanStackDevtools
            config={{ position: 'top-left', defaultOpen: true }}
          />,
          host,
        )
      })

      expect(getLiveConfigCalls()).toStrictEqual([
        { config: { customTrigger: undefined, openSourceUrl: undefined } },
      ])
    })
  })
})
