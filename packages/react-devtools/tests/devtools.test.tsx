import '@testing-library/jest-dom/vitest'
import { TanStackDevtoolsCore } from '@tanstack/devtools'
import { act, render, within } from '@testing-library/react'
import React, { useEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TanStackDevtools } from '../src/devtools'
import type {
  TanStackDevtoolsPluginProps,
  TanStackDevtoolsTheme,
} from '@tanstack/devtools'
import type { JSX } from 'react'

const mountMock = vi.fn<TanStackDevtoolsCore['mount']>()
const unmountMock = vi.fn<TanStackDevtoolsCore['unmount']>()
const setConfigMock = vi.fn<TanStackDevtoolsCore['setConfig']>()

// The real core does a full Solid DOM mount which is heavy in jsdom. Mock it
// down to the methods the React adapter actually calls (constructor + mount +
// unmount + setConfig), so we can drive the portal wiring in isolation.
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

describe('TanStackDevtools (React adapter)', () => {
  const props: TanStackDevtoolsPluginProps = {
    theme: 'dark',
    devtoolsOpen: true,
  }
  const containers: Array<HTMLElement> = []

  // The adapter only registers a container that is findable by its id in the
  // owner document, so every container carries an id and lives in the document.
  const createContainer = <TTagName extends keyof HTMLElementTagNameMap>(
    tagName: TTagName,
    id: string,
  ) => {
    const el = document.createElement(tagName)
    el.setAttribute('id', id)
    document.body.appendChild(el)
    containers.push(el)
    return el
  }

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

  const getCoreInit = () => CoreMock.mock.calls[0]![0]

  const getCorePlugin = () => getCoreInit().plugins![0]!

  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    containers.splice(0).forEach((el) => el.remove())
  })

  it('should construct the core only once across re-renders', () => {
    const { rerender } = render(
      <TanStackDevtools plugins={[{ id: 'p', name: 'P', render: <div /> }]} />,
    )

    rerender(
      <TanStackDevtools plugins={[{ id: 'q', name: 'Q', render: <div /> }]} />,
    )

    expect(CoreMock).toHaveBeenCalledTimes(1)
  })

  it('should mount the core into the rendered div', () => {
    render(<TanStackDevtools />)

    expect(mountMock).toHaveBeenCalledExactlyOnceWith(
      expect.any(HTMLDivElement),
    )
  })

  it('should forward a plugins change to the core via setConfig after mount', () => {
    const { rerender } = render(
      <TanStackDevtools plugins={[{ id: 'p', name: 'P', render: <div /> }]} />,
    )
    setConfigMock.mockClear()

    rerender(
      <TanStackDevtools plugins={[{ id: 'q', name: 'Q', render: <div /> }]} />,
    )

    expect(setConfigMock).toHaveBeenCalledExactlyOnceWith({
      plugins: [expect.objectContaining({ id: 'q', name: 'Q' })],
    })
  })

  it('should call unmount on the core when the component unmounts', () => {
    const { unmount } = render(<TanStackDevtools />)

    unmount()

    expect(unmountMock).toHaveBeenCalledExactlyOnceWith()
  })

  it('should portal a JSX element render into the plugin container', () => {
    render(
      <TanStackDevtools
        plugins={[{ id: 'p', name: 'P', render: <div data-testid="x" /> }]}
      />,
    )

    expect(getCorePlugin().id).toBe('p')

    const pluginEl = createContainer('div', 'p')

    act(() => {
      getCorePlugin().render(pluginEl, props)
    })

    expect(within(pluginEl).getByTestId('x')).toBeInTheDocument()
  })

  it.each(nodeCases)(
    'should portal $type and replace it with the next render',
    ({ value, html }) => {
      const { rerender } = render(
        <TanStackDevtools plugins={[{ id: 'p', name: 'P', render: value }]} />,
      )
      const pluginEl = createContainer('div', 'p')

      act(() => {
        getCorePlugin().render(pluginEl, props)
      })

      expect(pluginEl.innerHTML).toBe(html)

      rerender(
        <TanStackDevtools plugins={[{ id: 'p', name: 'P', render: <b /> }]} />,
      )
      act(() => {
        setConfigMock.mock.lastCall![0].plugins![0]!.render(pluginEl, props)
      })

      expect(pluginEl.innerHTML).toBe('<b></b>')
    },
  )

  it.each(nodeCases)(
    'should portal $type returned by a function render',
    ({ value, html }) => {
      render(
        <TanStackDevtools
          plugins={[{ id: 'p', name: 'P', render: () => value }]}
        />,
      )
      const pluginEl = createContainer('div', 'p')

      act(() => {
        getCorePlugin().render(pluginEl, props)
      })

      expect(pluginEl.innerHTML).toBe(html)
    },
  )

  it('should call a function render with the container and plugin props and portal its result', () => {
    const renderFn = vi.fn<
      (el: HTMLElement, props: TanStackDevtoolsPluginProps) => JSX.Element
    >(() => <div data-testid="render-fn" />)

    render(
      <TanStackDevtools plugins={[{ id: 'p', name: 'P', render: renderFn }]} />,
    )

    const pluginEl = createContainer('div', 'p')

    act(() => {
      getCorePlugin().render(pluginEl, props)
    })

    expect(renderFn).toHaveBeenCalledExactlyOnceWith(pluginEl, props)
    expect(within(pluginEl).getByTestId('render-fn')).toBeInTheDocument()
  })

  it('should not portal into a container whose id is not found in the document', () => {
    render(
      <TanStackDevtools
        plugins={[{ id: 'p', name: 'P', render: <div data-testid="x" /> }]}
      />,
    )

    const detachedEl = document.createElement('div')
    detachedEl.setAttribute('id', 'plugin-container-p')

    act(() => {
      getCorePlugin().render(detachedEl, props)
    })

    expect(detachedEl).toBeEmptyDOMElement()
  })

  it('should keep the registered container when the core renders into an element whose id is no longer found in the document', () => {
    const renderFn = vi.fn<
      (el: HTMLElement, props: TanStackDevtoolsPluginProps) => JSX.Element
    >((_, { theme }) => <div data-testid={theme} />)

    render(
      <TanStackDevtools plugins={[{ id: 'p', name: 'P', render: renderFn }]} />,
    )

    const pluginEl = createContainer('div', 'plugin-container-p')

    act(() => {
      getCorePlugin().render(pluginEl, props)
    })

    pluginEl.remove()
    const detachedEl = document.createElement('div')
    detachedEl.setAttribute('id', 'plugin-container-p')

    act(() => {
      getCorePlugin().render(detachedEl, { ...props, theme: 'light' })
    })

    // The registered container is detached too, so its content is checked
    // directly instead of with `toBeInTheDocument`.
    expect(pluginEl).toContainHTML('<div data-testid="light"></div>')
    expect(pluginEl).not.toContainHTML('<div data-testid="dark"></div>')
    expect(detachedEl).toBeEmptyDOMElement()
  })

  it('updates and removes a single portal when render changes the pane id', () => {
    render(
      <TanStackDevtools
        plugins={[
          {
            id: 'p',
            name: 'P',
            render: (el, { theme }) => {
              el.id = 'custom-p'
              return <span>{theme}</span>
            },
          },
        ]}
      />,
    )
    const pane = createContainer('div', 'plugin-container-p')
    const plugin = getCorePlugin()
    act(() => {
      plugin.render(pane, props)
    })
    expect(pane.textContent).toBe('dark')
    act(() => {
      plugin.render(pane, { ...props, theme: 'light' })
    })
    expect(pane.textContent).toBe('light')
    act(() => {
      plugin.destroy!('p')
    })
    expect(pane).toBeEmptyDOMElement()
  })

  it('should unmount the plugin when the core destroys its pane and forward the plugin destroy', () => {
    const cleanup = vi.fn<() => void>()
    const destroy = vi.fn<(pluginId: string) => void>()
    const Plugin = () => {
      useEffect(() => cleanup, [])
      return <div data-testid="plugin" />
    }

    render(
      <TanStackDevtools
        plugins={[{ id: 'p', name: 'P', render: <Plugin />, destroy }]}
      />,
    )

    const pluginEl = createContainer('div', 'plugin-container-p')

    act(() => {
      getCorePlugin().render(pluginEl, props)
    })

    expect(within(pluginEl).getByTestId('plugin')).toBeInTheDocument()

    act(() => {
      getCorePlugin().destroy!('p')
    })

    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(within(pluginEl).queryByTestId('plugin')).not.toBeInTheDocument()
    expect(destroy).toHaveBeenCalledExactlyOnceWith('p')
  })

  it('should mount the plugin again when the core renders its pane after destroying it', () => {
    const cleanup = vi.fn<() => void>()
    const Plugin = () => {
      useEffect(() => cleanup, [])
      return <div data-testid="plugin" />
    }

    render(
      <TanStackDevtools
        plugins={[{ id: 'p', name: 'P', render: <Plugin /> }]}
      />,
    )

    act(() => {
      getCorePlugin().render(
        createContainer('div', 'plugin-container-p'),
        props,
      )
    })

    act(() => {
      getCorePlugin().destroy!('p')
    })

    expect(cleanup).toHaveBeenCalledTimes(1)

    // Reopening a pane gives the plugin a new element with the same id.
    containers.splice(0).forEach((el) => el.remove())
    const pluginEl = createContainer('div', 'plugin-container-p')

    act(() => {
      getCorePlugin().render(pluginEl, props)
    })

    expect(within(pluginEl).getByTestId('plugin')).toBeInTheDocument()
    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('should keep other plugins mounted when one plugin is destroyed', () => {
    const cleanup = vi.fn<() => void>()
    const Plugin = () => {
      useEffect(() => cleanup, [])
      return <div data-testid="q" />
    }

    render(
      <TanStackDevtools
        plugins={[
          { id: 'p', name: 'P', render: <div /> },
          { id: 'q', name: 'Q', render: <Plugin /> },
        ]}
      />,
    )

    const [pluginP, pluginQ] = getCoreInit().plugins!
    const pluginQEl = createContainer('div', 'plugin-container-q')

    act(() => {
      pluginP!.render(createContainer('div', 'plugin-container-p'), props)
      pluginQ!.render(pluginQEl, props)
    })

    act(() => {
      pluginP!.destroy!('p')
    })

    expect(cleanup).not.toHaveBeenCalled()
    expect(within(pluginQEl).getByTestId('q')).toBeInTheDocument()
  })

  it('should pass a string name through to the core unchanged', () => {
    render(
      <TanStackDevtools plugins={[{ id: 'p', name: 'P', render: <div /> }]} />,
    )

    expect(getCorePlugin().name).toBe('P')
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
      )
    })
    const plugin = getCorePlugin()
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

  it('should portal a JSX element name into the title container', () => {
    render(
      <TanStackDevtools
        plugins={[
          {
            id: 'p',
            name: <span data-testid="title-element" />,
            render: <div />,
          },
        ]}
      />,
    )

    const { name } = getCorePlugin()
    const titleEl = createContainer('h3', 'title-p')

    act(() => {
      ;(name as Exclude<typeof name, string>)(titleEl, props)
    })

    expect(within(titleEl).getByTestId('title-element')).toBeInTheDocument()
  })

  it.each(nodeCases.filter(({ value }) => typeof value !== 'string'))(
    'should portal $type name into the title container',
    ({ value, html }) => {
      render(
        <TanStackDevtools plugins={[{ id: 'p', name: value, render: null }]} />,
      )
      const { name } = getCorePlugin()
      const titleEl = createContainer('h3', 'title-p')

      act(() => {
        ;(name as Exclude<typeof name, string>)(titleEl, props)
      })

      expect(titleEl.innerHTML).toBe(html)
    },
  )

  it('should portal a string returned by a function name', () => {
    render(
      <TanStackDevtools
        plugins={[{ id: 'p', name: () => 'title', render: null }]}
      />,
    )
    const { name } = getCorePlugin()
    const titleEl = createContainer('h3', 'title-p')

    act(() => {
      ;(name as Exclude<typeof name, string>)(titleEl, props)
    })

    expect(titleEl.innerHTML).toBe('title')
  })

  it('should call a function name with the title container and plugin props and portal its result', () => {
    const nameFn = vi.fn<
      (el: HTMLElement, props: TanStackDevtoolsPluginProps) => JSX.Element
    >(() => <span data-testid="title-fn" />)

    render(
      <TanStackDevtools
        plugins={[{ id: 'p', name: nameFn, render: <div /> }]}
      />,
    )

    const { name } = getCorePlugin()
    const titleEl = createContainer('h3', 'title-p')

    act(() => {
      ;(name as Exclude<typeof name, string>)(titleEl, props)
    })

    expect(nameFn).toHaveBeenCalledExactlyOnceWith(titleEl, props)
    expect(within(titleEl).getByTestId('title-fn')).toBeInTheDocument()
  })

  it('should pass the trigger element and props to a function custom trigger and portal its result', () => {
    const triggerFn = vi.fn<
      (el: HTMLElement, props: { theme: TanStackDevtoolsTheme }) => JSX.Element
    >(() => <button data-testid="trigger-fn" />)

    render(<TanStackDevtools config={{ customTrigger: triggerFn }} />)

    const { customTrigger } = getCoreInit().config!
    const triggerEl = createContainer('div', 'trigger')

    act(() => {
      customTrigger!(triggerEl, { theme: 'light' })
    })

    expect(triggerFn).toHaveBeenCalledExactlyOnceWith(triggerEl, {
      theme: 'light',
    })
    expect(within(triggerEl).getByTestId('trigger-fn')).toBeInTheDocument()
  })

  it('should portal a JSX element custom trigger into the trigger element', () => {
    render(
      <TanStackDevtools
        config={{ customTrigger: <button data-testid="trigger-element" /> }}
      />,
    )

    const { customTrigger } = getCoreInit().config!
    const triggerEl = createContainer('div', 'trigger')

    act(() => {
      customTrigger!(triggerEl, { theme: 'dark' })
    })

    expect(within(triggerEl).getByTestId('trigger-element')).toBeInTheDocument()
  })

  it('should portal the current custom trigger when it changes after the core called it', () => {
    const { rerender } = render(
      <TanStackDevtools
        config={{ customTrigger: <button data-testid="trigger-before" /> }}
      />,
    )

    const { customTrigger } = getCoreInit().config!
    const triggerEl = createContainer('div', 'trigger')

    act(() => {
      customTrigger!(triggerEl, { theme: 'dark' })
    })

    rerender(
      <TanStackDevtools
        config={{ customTrigger: <button data-testid="trigger-after" /> }}
      />,
    )

    expect(within(triggerEl).getByTestId('trigger-after')).toBeInTheDocument()
    expect(
      within(triggerEl).queryByTestId('trigger-before'),
    ).not.toBeInTheDocument()
  })

  it.each(nodeCases.filter(({ value }) => Boolean(value)))(
    'should portal $type custom trigger into the trigger element',
    ({ value, html }) => {
      render(<TanStackDevtools config={{ customTrigger: value }} />)
      const triggerEl = createContainer('div', 'trigger')

      act(() => {
        getCoreInit().config!.customTrigger!(triggerEl, { theme: 'dark' })
      })

      expect(triggerEl.innerHTML).toBe(html)
    },
  )

  it.each(nodeCases.filter(({ value }) => !value))(
    'should keep the default trigger when the custom trigger is $type',
    ({ value }) => {
      render(<TanStackDevtools config={{ customTrigger: value }} />)

      expect(getCoreInit().config!.customTrigger).toBeUndefined()
    },
  )

  it('should pass an undefined custom trigger to the core when none is configured', () => {
    render(<TanStackDevtools config={{ hideUntilHover: true }} />)

    expect(getCoreInit().config).toStrictEqual({
      hideUntilHover: true,
      customTrigger: undefined,
    })
  })

  it('should clear the custom trigger in the core via setConfig when it is removed after mount', () => {
    const openSourceUrl = (source: string) => source
    const { rerender } = render(
      <TanStackDevtools
        config={{ customTrigger: <button />, openSourceUrl }}
      />,
    )
    setConfigMock.mockClear()

    rerender(<TanStackDevtools config={{ openSourceUrl }} />)

    expect(setConfigMock).toHaveBeenCalledTimes(1)
    // 'toStrictEqual' keeps a key passed as 'undefined' apart from a missing key.
    expect(setConfigMock.mock.calls[0]![0]).toStrictEqual({
      config: { customTrigger: undefined, openSourceUrl },
    })
  })

  it('should pass the stable custom trigger wrapper to the core via setConfig when it is added after mount', () => {
    const { rerender } = render(<TanStackDevtools />)
    setConfigMock.mockClear()

    rerender(<TanStackDevtools config={{ customTrigger: <button /> }} />)

    expect(setConfigMock).toHaveBeenCalledTimes(1)
    const { customTrigger } = setConfigMock.mock.calls[0]![0].config!
    expect(customTrigger).toBeTypeOf('function')
    expect(setConfigMock.mock.calls[0]![0]).toStrictEqual({
      config: { customTrigger, openSourceUrl: undefined },
    })

    // The wrapper sent after mount portals the current trigger like the one
    // passed at construction.
    rerender(
      <TanStackDevtools
        config={{ customTrigger: <button data-testid="trigger-added" /> }}
      />,
    )
    const triggerEl = createContainer('div', 'trigger')

    act(() => {
      customTrigger!(triggerEl, { theme: 'dark' })
    })

    expect(within(triggerEl).getByTestId('trigger-added')).toBeInTheDocument()
  })

  it('should pass the same custom trigger wrapper that the core was constructed with', () => {
    const { rerender } = render(
      <TanStackDevtools config={{ customTrigger: <button /> }} />,
    )
    setConfigMock.mockClear()

    const openSourceUrl = (source: string) => source
    rerender(
      <TanStackDevtools
        config={{ customTrigger: <button />, openSourceUrl }}
      />,
    )

    expect(setConfigMock).toHaveBeenCalledTimes(1)
    expect(setConfigMock.mock.calls[0]![0]).toStrictEqual({
      config: {
        customTrigger: getCoreInit().config!.customTrigger,
        openSourceUrl,
      },
    })
  })

  it('should forward a swapped openSourceUrl to the core via setConfig after mount', () => {
    const openSourceUrlA = (source: string) => `a:${source}`
    const openSourceUrlB = (source: string) => `b:${source}`
    const { rerender } = render(
      <TanStackDevtools config={{ openSourceUrl: openSourceUrlA }} />,
    )
    setConfigMock.mockClear()

    rerender(<TanStackDevtools config={{ openSourceUrl: openSourceUrlB }} />)

    expect(setConfigMock).toHaveBeenCalledTimes(1)
    expect(setConfigMock.mock.calls[0]![0]).toStrictEqual({
      config: { customTrigger: undefined, openSourceUrl: openSourceUrlB },
    })
  })

  it('should not call setConfig when only the custom trigger element changes', () => {
    const { rerender } = render(
      <TanStackDevtools
        config={{ customTrigger: <button data-testid="a" /> }}
      />,
    )
    setConfigMock.mockClear()

    rerender(
      <TanStackDevtools
        config={{ customTrigger: <button data-testid="b" /> }}
      />,
    )

    expect(setConfigMock).not.toHaveBeenCalled()
  })
})
