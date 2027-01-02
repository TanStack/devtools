import { TanStackDevtoolsCore } from '@tanstack/devtools'
import { createContext, render } from 'preact'
import { useContext, useEffect, useLayoutEffect, useState } from 'preact/hooks'
import { act } from 'preact/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TanStackDevtools } from '../src/devtools'
import type {
  TanStackDevtoolsConfig,
  TanStackDevtoolsPlugin,
  TanStackDevtoolsPluginProps,
  TanStackDevtoolsTheme,
} from '@tanstack/devtools'
import type { JSX } from 'preact'

const mountMock = vi.fn<TanStackDevtoolsCore['mount']>()
const unmountMock = vi.fn<TanStackDevtoolsCore['unmount']>()
const setConfigMock = vi.fn<TanStackDevtoolsCore['setConfig']>()

// The real core does a full Solid mount. The adapter only needs these methods.
// oxlint-disable-next-line vitest/prefer-import-in-mock -- the mocked core class has '#private' fields, so it is replaced with a plain constructor instead of a typed partial module
vi.mock('@tanstack/devtools', () => ({
  PLUGIN_CONTAINER_ID: 'plugin-container',
  // Vitest 4 constructs mocks with `new`. Arrow functions are not constructors.
  TanStackDevtoolsCore: vi.fn<(this: TanStackDevtoolsCore) => void>(function (
    this: TanStackDevtoolsCore,
  ) {
    this.mount = mountMock
    this.unmount = unmountMock
    this.setConfig = setConfigMock
  }),
}))

const CoreMock = vi.mocked(TanStackDevtoolsCore)

const props = { theme: 'dark' as const, devtoolsOpen: true }

const getCoreInit = () => CoreMock.mock.calls[0]![0]

const getCorePlugins = () =>
  (CoreMock.mock.calls[0]![0] as { plugins: Array<TanStackDevtoolsPlugin> })
    .plugins

// The adapter only portals into containers it can find by id.
const createContainer = <TTagName extends keyof HTMLElementTagNameMap>(
  tagName: TTagName,
  id: string,
) => {
  const el = document.createElement(tagName)
  el.id = id
  document.body.appendChild(el)
  return el
}

const AppContext = createContext('default')

function Consumer() {
  return <span data-testid="value">{useContext(AppContext)}</span>
}

describe('TanStackDevtools (Preact adapter)', () => {
  const host = document.createElement('div')

  const nodeCases = [
    { type: 'null', value: null, html: '' },
    { type: 'undefined', value: undefined, html: '' },
    { type: 'false', value: false, html: '' },
    { type: 'an empty string', value: '', html: '' },
    { type: 'a string', value: 'text', html: 'text' },
    { type: 'zero', value: 0, html: '0' },
    { type: 'a number', value: 1, html: '1' },
    { type: 'an array', value: ['a', null, <i key="i" />], html: 'a<i></i>' },
    { type: 'a fragment', value: <>fragment</>, html: 'fragment' },
  ]

  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    act(() => {
      render(null, host)
    })
    document.body.innerHTML = ''
  })

  it('constructs the core only once across re-renders', () => {
    act(() => {
      render(
        <TanStackDevtools
          plugins={[{ id: 'p', name: 'P', render: <div /> }]}
        />,
        host,
      )
    })

    act(() => {
      render(
        <TanStackDevtools
          plugins={[{ id: 'q', name: 'Q', render: <div /> }]}
        />,
        host,
      )
    })

    expect(CoreMock).toHaveBeenCalledTimes(1)
  })

  it('mounts the core into the rendered div', () => {
    act(() => {
      render(<TanStackDevtools />, host)
    })

    expect(mountMock).toHaveBeenCalledExactlyOnceWith(
      expect.any(HTMLDivElement),
    )
  })

  it('passes a plugins change to the core via `setConfig` after mount', () => {
    act(() => {
      render(
        <TanStackDevtools
          plugins={[{ id: 'p', name: 'P', render: <div /> }]}
        />,
        host,
      )
    })
    setConfigMock.mockClear()

    act(() => {
      render(
        <TanStackDevtools
          plugins={[{ id: 'q', name: 'Q', render: <div /> }]}
        />,
        host,
      )
    })

    expect(setConfigMock).toHaveBeenCalledExactlyOnceWith({
      plugins: [expect.objectContaining({ id: 'q', name: 'Q' })],
    })
  })

  it('unmounts the core when the component unmounts', () => {
    act(() => {
      render(<TanStackDevtools />, host)
    })

    act(() => {
      render(null, host)
    })

    expect(unmountMock).toHaveBeenCalledExactlyOnceWith()
  })

  it('calls a function render with the container and plugin props and renders its result', () => {
    const renderFn = vi.fn<
      (el: HTMLElement, props: TanStackDevtoolsPluginProps) => JSX.Element
    >(() => <span>render fn</span>)

    act(() => {
      render(
        <TanStackDevtools
          plugins={[{ id: 'p', name: 'P', render: renderFn }]}
        />,
        host,
      )
    })
    const pluginEl = createContainer('div', 'p')

    act(() => {
      getCorePlugins()[0]!.render(pluginEl, props)
    })

    expect(renderFn).toHaveBeenCalledExactlyOnceWith(pluginEl, props)
    expect(pluginEl.textContent).toBe('render fn')
  })

  it.each(nodeCases)(
    'renders $type and replaces it with the next render',
    ({ value, html }) => {
      act(() => {
        render(
          <TanStackDevtools
            plugins={[{ id: 'p', name: 'P', render: value }]}
          />,
          host,
        )
      })
      const pluginEl = createContainer('div', 'p')

      act(() => {
        getCorePlugins()[0]!.render(pluginEl, props)
      })

      expect(pluginEl.innerHTML).toBe(html)

      act(() => {
        render(
          <TanStackDevtools
            plugins={[{ id: 'p', name: 'P', render: <b /> }]}
          />,
          host,
        )
      })
      act(() => {
        setConfigMock.mock.lastCall![0].plugins![0]!.render(pluginEl, props)
      })

      expect(pluginEl.innerHTML).toBe('<b></b>')
    },
  )

  it.each(nodeCases)(
    'renders $type returned by a function render',
    ({ value, html }) => {
      act(() => {
        render(
          <TanStackDevtools
            plugins={[{ id: 'p', name: 'P', render: () => value }]}
          />,
          host,
        )
      })
      const pluginEl = createContainer('div', 'p')

      act(() => {
        getCorePlugins()[0]!.render(pluginEl, props)
      })

      expect(pluginEl.innerHTML).toBe(html)
    },
  )

  it('does not render into a container whose id is not found in the document', () => {
    act(() => {
      render(
        <TanStackDevtools
          plugins={[{ id: 'p', name: 'P', render: <span>plugin</span> }]}
        />,
        host,
      )
    })
    const detachedEl = document.createElement('div')
    detachedEl.id = 'plugin-container-p'

    act(() => {
      getCorePlugins()[0]!.render(detachedEl, props)
    })

    expect(detachedEl.textContent).toBe('')
  })

  it('keeps the registered container when the core renders into an element whose id is no longer found in the document', () => {
    act(() => {
      render(
        <TanStackDevtools
          plugins={[
            {
              id: 'p',
              name: 'P',
              render: (_, { theme }) => <span>{theme}</span>,
            },
          ]}
        />,
        host,
      )
    })
    const pluginEl = createContainer('div', 'plugin-container-p')

    act(() => {
      getCorePlugins()[0]!.render(pluginEl, props)
    })

    pluginEl.remove()
    const detachedEl = document.createElement('div')
    detachedEl.id = 'plugin-container-p'

    act(() => {
      getCorePlugins()[0]!.render(detachedEl, { ...props, theme: 'light' })
    })

    expect(pluginEl.textContent).toBe('light')
    expect(detachedEl.textContent).toBe('')
  })

  it('passes a string name through to the core unchanged', () => {
    act(() => {
      render(
        <TanStackDevtools
          plugins={[{ id: 'p', name: 'P', render: <div /> }]}
        />,
        host,
      )
    })

    expect(getCorePlugins()[0]!.name).toBe('P')
  })

  it('retires a renamed title without unmounting its replacement', () => {
    const cleanup = vi.fn<() => void>()
    function Title() {
      useEffect(() => cleanup, [])
      return <span>title</span>
    }
    const name = (heading: HTMLElement) => {
      heading.id = 'renamed'
      return <Title />
    }
    act(() => {
      render(
        <TanStackDevtools plugins={[{ id: 'p', name, render: <div /> }]} />,
        host,
      )
    })
    const plugin = getCorePlugins()[0]!
    const renderTitle = plugin.name as Exclude<typeof plugin.name, string>
    const first = createContainer('h3', 'title-p')
    act(() => {
      renderTitle(first, props)
    })
    expect(first.textContent).toBe('title')
    act(() => {
      first.remove()
      plugin.destroyTitle?.(first)
    })
    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(first.textContent).toBe('')

    const next = createContainer('h3', 'title-p')
    act(() => {
      renderTitle(next, props)
      plugin.destroyTitle?.(first)
    })
    expect(next.textContent).toBe('title')
    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('renders an element name into the title container', () => {
    act(() => {
      render(
        <TanStackDevtools
          plugins={[
            { id: 'p', name: <span>title element</span>, render: <div /> },
          ]}
        />,
        host,
      )
    })
    const { name } = getCorePlugins()[0]!
    const titleEl = createContainer('h3', 'title-p')

    act(() => {
      ;(name as Exclude<typeof name, string>)(titleEl, props)
    })

    expect(titleEl.textContent).toBe('title element')
  })

  it.each(nodeCases.filter(({ value }) => typeof value !== 'string'))(
    'renders $type name into the title container',
    ({ value, html }) => {
      act(() => {
        render(
          <TanStackDevtools
            plugins={[{ id: 'p', name: value, render: null }]}
          />,
          host,
        )
      })
      const { name } = getCorePlugins()[0]!
      const titleEl = createContainer('h3', 'title-p')

      act(() => {
        ;(name as Exclude<typeof name, string>)(titleEl, props)
      })

      expect(titleEl.innerHTML).toBe(html)
    },
  )

  it('renders a string returned by a function name', () => {
    act(() => {
      render(
        <TanStackDevtools
          plugins={[{ id: 'p', name: () => 'title', render: null }]}
        />,
        host,
      )
    })
    const { name } = getCorePlugins()[0]!
    const titleEl = createContainer('h3', 'title-p')

    act(() => {
      ;(name as Exclude<typeof name, string>)(titleEl, props)
    })

    expect(titleEl.innerHTML).toBe('title')
  })

  it('calls a function name with the title container and plugin props and renders its result', () => {
    const nameFn = vi.fn<
      (el: HTMLElement, props: TanStackDevtoolsPluginProps) => JSX.Element
    >(() => <span>title fn</span>)

    act(() => {
      render(
        <TanStackDevtools
          plugins={[{ id: 'p', name: nameFn, render: <div /> }]}
        />,
        host,
      )
    })
    const { name } = getCorePlugins()[0]!
    const titleEl = createContainer('h3', 'title-p')

    act(() => {
      ;(name as Exclude<typeof name, string>)(titleEl, props)
    })

    expect(nameFn).toHaveBeenCalledExactlyOnceWith(titleEl, props)
    expect(titleEl.textContent).toBe('title fn')
  })

  it('passes the trigger element and props to a function custom trigger and renders its result', () => {
    const triggerFn = vi.fn<
      (el: HTMLElement, props: { theme: TanStackDevtoolsTheme }) => JSX.Element
    >(() => <button>trigger fn</button>)

    act(() => {
      render(<TanStackDevtools config={{ customTrigger: triggerFn }} />, host)
    })
    const { customTrigger } = getCoreInit().config!
    const triggerEl = createContainer('div', 'trigger')

    act(() => {
      customTrigger!(triggerEl, { theme: 'light' })
    })

    expect(triggerFn).toHaveBeenCalledExactlyOnceWith(triggerEl, {
      theme: 'light',
    })
    expect(triggerEl.textContent).toBe('trigger fn')
  })

  it.each(nodeCases.filter(({ value }) => Boolean(value)))(
    'renders $type custom trigger into the trigger element',
    ({ value, html }) => {
      act(() => {
        render(<TanStackDevtools config={{ customTrigger: value }} />, host)
      })
      const triggerEl = createContainer('div', 'trigger')

      act(() => {
        getCoreInit().config!.customTrigger!(triggerEl, { theme: 'dark' })
      })

      expect(triggerEl.innerHTML).toBe(html)
    },
  )

  it.each(nodeCases.filter(({ value }) => !value))(
    'keeps the default trigger when the custom trigger is $type',
    ({ value }) => {
      act(() => {
        render(<TanStackDevtools config={{ customTrigger: value }} />, host)
      })

      expect(getCoreInit().config!.customTrigger).toBeUndefined()
    },
  )

  it('passes an undefined custom trigger to the core when none is configured', () => {
    act(() => {
      render(<TanStackDevtools config={{ hideUntilHover: true }} />, host)
    })

    expect(getCoreInit().config).toStrictEqual({
      hideUntilHover: true,
      customTrigger: undefined,
    })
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

    it('unmounts the plugin before the shell detaches its pane when the plugin render changes the pane id', () => {
      const cleanup = vi.fn<() => void>()
      const destroy = vi.fn<(pluginId: string) => void>()
      function Plugin() {
        useLayoutEffect(() => cleanup, [])
        return <span>plugin</span>
      }

      act(() => {
        render(
          <TanStackDevtools
            plugins={[
              {
                id: 'p',
                name: 'P',
                render: (el) => {
                  el.id = 'custom-p'
                  return <Plugin />
                },
                destroy,
              },
            ]}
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
        plugin!.render(pane, { ...props, theme: 'light' })
      })
      expect(pane.textContent).toBe('plugin')

      act(() => {
        plugin!.destroy!('p')
        expect(pane.textContent).toBe('')
        expect(cleanup).toHaveBeenCalledTimes(1)
        pane.remove()
      })
      expect(pane.textContent).toBe('')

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
    const getSetConfig = () => setConfigMock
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
