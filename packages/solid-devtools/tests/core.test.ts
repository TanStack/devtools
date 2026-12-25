import { TanStackDevtoolsCore } from '@tanstack/devtools'
import {
  createMemo,
  createRoot,
  createSignal,
  flush,
  merge,
  onCleanup,
} from 'solid-js'
import * as Solid from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SolidDevtoolsCore from '../src/core'
import type {
  TanStackDevtoolsConfig,
  TanStackDevtoolsPlugin,
  TanStackDevtoolsPluginProps,
} from '@tanstack/devtools'
import type { TanStackDevtoolsSolidPlugin } from '../src/core'

// Solid 2 splits a render effect into a tracked read and an apply step.
const isSolid2: boolean = 'onSettled' in Solid
const inUpdate: (fn: () => void) => void =
  (Solid as { batch?: (fn: () => void) => void }).batch ?? ((fn) => fn())
function renderEffect<T>(compute: () => T, apply: (value: T) => void) {
  if (isSolid2) {
    ;(Solid.createRenderEffect as any)(compute, apply)
  } else {
    ;(Solid.createRenderEffect as any)(() => apply(compute()))
  }
}

describe('SolidDevtoolsCore', () => {
  beforeEach(() => {
    vi.spyOn(TanStackDevtoolsCore.prototype, 'setConfig').mockImplementation(
      () => {},
    )
    vi.spyOn(TanStackDevtoolsCore.prototype, 'mount').mockImplementation(
      () => {},
    )
    vi.spyOn(TanStackDevtoolsCore.prototype, 'unmount').mockImplementation(
      () => {},
    )
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('should pass removed `customTrigger` and `openSourceUrl` to `setConfig` as `undefined`', () => {
    const [config, setConfig] = createSignal<Partial<TanStackDevtoolsConfig>>({
      customTrigger: () => {},
      openSourceUrl: (source) => source,
    })
    const dispose = createRoot((disposeRoot) => {
      SolidDevtoolsCore({
        get config() {
          return config()
        },
      })
      return disposeRoot
    })
    flush()

    setConfig({})
    flush()

    const coreSetConfig = vi.mocked(TanStackDevtoolsCore.prototype.setConfig)
    const lastConfig = coreSetConfig.mock.lastCall![0].config!

    expect(Object.hasOwn(lastConfig, 'customTrigger')).toBe(true)
    expect(lastConfig.customTrigger).toBeUndefined()
    expect(Object.hasOwn(lastConfig, 'openSourceUrl')).toBe(true)
    expect(lastConfig.openSourceUrl).toBeUndefined()

    dispose()
  })

  it('should dispose the title and call the plugin `destroyTitle` when the heading is removed', () => {
    const cleanup = vi.fn<() => void>()
    const destroyTitle = vi.fn<(heading: HTMLHeadingElement) => void>()
    const dispose = createRoot((disposeRoot) => {
      SolidDevtoolsCore({
        plugins: [
          {
            id: 'probe',
            name: () => {
              onCleanup(cleanup)
              const span = document.createElement('span')
              span.textContent = 'Probe'
              return span
            },
            render: () => null,
            destroyTitle,
          },
        ],
      })
      return disposeRoot
    })
    flush()

    const coreSetConfig = vi.mocked(TanStackDevtoolsCore.prototype.setConfig)
    const plugin = coreSetConfig.mock.lastCall![0]
      .plugins![0] as TanStackDevtoolsPlugin
    const heading = document.createElement('h3')
    ;(plugin.name as Exclude<TanStackDevtoolsPlugin['name'], string>)(heading, {
      theme: 'dark',
      devtoolsOpen: false,
    })
    flush()

    expect(heading.textContent).toBe('Probe')

    plugin.destroyTitle!(heading)

    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(heading.textContent).toBe('')
    expect(destroyTitle).toHaveBeenCalledExactlyOnceWith(heading)

    dispose()

    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('should call the plugin `destroyTitle` even if disposing the title throws', () => {
    const error = new Error('cleanup failed')
    const destroyTitle = vi.fn<(heading: HTMLHeadingElement) => void>()
    const dispose = createRoot((disposeRoot) => {
      SolidDevtoolsCore({
        plugins: [
          {
            id: 'probe',
            name: () => {
              onCleanup(() => {
                throw error
              })
              return document.createElement('span')
            },
            render: () => null,
            destroyTitle,
          },
        ],
      })
      return disposeRoot
    })
    flush()

    const coreSetConfig = vi.mocked(TanStackDevtoolsCore.prototype.setConfig)
    const plugin = coreSetConfig.mock.lastCall![0]
      .plugins![0] as TanStackDevtoolsPlugin
    const heading = document.createElement('h3')
    ;(plugin.name as Exclude<TanStackDevtoolsPlugin['name'], string>)(heading, {
      theme: 'dark',
      devtoolsOpen: false,
    })
    flush()

    expect(() => plugin.destroyTitle!(heading)).toThrow(error)
    expect(destroyTitle).toHaveBeenCalledExactlyOnceWith(heading)

    dispose()
  })

  /** Mounts the devtools with `plugins` and returns the plugin the core got. */
  function mountPlugins(plugins: () => Array<TanStackDevtoolsSolidPlugin>) {
    const dispose = createRoot((disposeRoot) => {
      SolidDevtoolsCore({
        get plugins() {
          return plugins()
        },
      })
      return disposeRoot
    })
    flush()
    const plugin = () =>
      vi.mocked(TanStackDevtoolsCore.prototype.setConfig).mock.lastCall![0]
        .plugins![0] as TanStackDevtoolsPlugin
    return { plugin, dispose }
  }

  it('should update the props of a rendered plugin pane in place when a value changes', () => {
    const cleanup = vi.fn<() => void>()
    let theme: (() => string) | undefined
    let received: TanStackDevtoolsPluginProps | undefined
    const render = vi.fn<
      (el: HTMLElement, props: TanStackDevtoolsPluginProps) => Node
    >((_el, props) => {
      received = props
      theme = createMemo(() => props.theme)
      onCleanup(cleanup)
      return document.createElement('span')
    })
    const { plugin, dispose } = mountPlugins(() => [
      { id: 'probe', name: 'Probe', render },
    ])
    const el = document.createElement('div')
    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()
    const node = el.firstChild

    plugin().render(el, { theme: 'light', devtoolsOpen: true })
    flush()

    expect(render).toHaveBeenCalledTimes(1)
    expect(cleanup).not.toHaveBeenCalled()
    expect(el.firstChild).toBe(node)
    expect(theme!()).toBe('light')
    expect({ ...received }).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })

    dispose()
    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('should not update the props of a rendered plugin pane when `render` is called again with the same values', () => {
    let runs = 0
    let read: (() => unknown) | undefined
    const { plugin, dispose } = mountPlugins(() => [
      {
        id: 'probe',
        name: 'Probe',
        render: (_el, props) => {
          read = createMemo(() => {
            runs++
            return [props.theme, props.devtoolsOpen]
          })
          return document.createElement('span')
        },
      },
    ])
    const el = document.createElement('div')
    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()
    read!()
    const before = runs

    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()
    read!()

    expect(runs).toBe(before)

    dispose()
  })

  it('should update a plugin pane when the props object it was rendered with is mutated', () => {
    let theme: (() => string) | undefined
    const render = vi.fn<
      (el: HTMLElement, props: TanStackDevtoolsPluginProps) => Node
    >((_el, props) => {
      theme = createMemo(() => props.theme)
      return document.createElement('span')
    })
    const { plugin, dispose } = mountPlugins(() => [
      { id: 'probe', name: 'Probe', render },
    ])
    const el = document.createElement('div')
    const renderProps: TanStackDevtoolsPluginProps = {
      theme: 'dark',
      devtoolsOpen: true,
    }
    plugin().render(el, renderProps)
    flush()
    expect(theme!()).toBe('dark')
    renderProps.theme = 'light'
    plugin().render(el, renderProps)
    flush()

    expect(render).toHaveBeenCalledTimes(1)
    expect(theme!()).toBe('light')

    dispose()
  })

  it('should update merged plugin props in place without running `render` again', () => {
    let theme: (() => unknown) | undefined
    const render = vi.fn<
      (el: HTMLElement, props: TanStackDevtoolsPluginProps) => Node
    >((_el, props) => {
      const merged = merge(props, { extra: true })
      theme = createMemo(() => merged.theme)
      return document.createElement('span')
    })
    const { plugin, dispose } = mountPlugins(() => [
      { id: 'probe', name: 'Probe', render },
    ])
    const el = document.createElement('div')
    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()
    plugin().render(el, { theme: 'light', devtoolsOpen: true })
    flush()

    expect(render).toHaveBeenCalledTimes(1)
    expect(theme!()).toBe('light')

    dispose()
  })

  it('should run a `render` function again when it reads a changed prop at its top level', () => {
    const render = vi.fn<
      (el: HTMLElement, props: TanStackDevtoolsPluginProps) => Node
    >((_el, { theme }) => {
      const span = document.createElement('span')
      span.textContent = theme
      return span
    })
    const { plugin, dispose } = mountPlugins(() => [
      { id: 'probe', name: 'Probe', render },
    ])
    const el = document.createElement('div')
    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()
    plugin().render(el, { theme: 'light', devtoolsOpen: true })
    flush()

    expect(render).toHaveBeenCalledTimes(2)
    expect(el.textContent).toBe('light')

    dispose()
  })

  it('should render the plugin pane again when the plugin `render` changes', () => {
    const cleanup = vi.fn<() => void>()
    const first = vi.fn<() => Node>(() => {
      onCleanup(cleanup)
      return document.createElement('span')
    })
    const second = vi.fn<() => Node>(() => document.createElement('b'))
    const [render, setRender] = createSignal<() => Node>(() => first)
    const { plugin, dispose } = mountPlugins(() => [
      { id: 'probe', name: 'Probe', render: render() },
    ])
    const el = document.createElement('div')
    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()

    setRender(() => second)
    flush()
    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()

    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(second).toHaveBeenCalledTimes(1)
    expect(el.firstChild?.nodeName).toBe('B')

    dispose()
  })

  it('should render the new plugin pane when disposing the previous one throws', () => {
    const error = new Error('cleanup failed')
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const first = vi.fn<() => Node>(() => {
      onCleanup(() => {
        throw error
      })
      return document.createElement('span')
    })
    const second = vi.fn<() => Node>(() => document.createElement('b'))
    const [render, setRender] = createSignal<() => Node>(() => first)
    const { plugin, dispose } = mountPlugins(() => [
      { id: 'probe', name: 'Probe', render: render() },
    ])
    const el = document.createElement('div')
    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()

    setRender(() => second)
    flush()
    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()

    expect(second).toHaveBeenCalledTimes(1)
    expect(el.childNodes).toHaveLength(1)
    expect(el.firstChild?.nodeName).toBe('B')
    expect(consoleError).toHaveBeenCalledWith(error)

    dispose()
  })

  it('should render the plugin pane again after `destroy`, even with the same prop values', () => {
    const render = vi.fn<() => Node>(() => document.createElement('span'))
    const { plugin, dispose } = mountPlugins(() => [
      { id: 'probe', name: 'Probe', render },
    ])
    const el = document.createElement('div')
    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()
    plugin().destroy!('probe')
    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()

    expect(render).toHaveBeenCalledTimes(2)
    expect(el.childNodes).toHaveLength(1)

    dispose()
  })

  it('should render the plugin pane again with the same prop values after the renderer throws', () => {
    const render = vi.fn<() => Node>(() => document.createElement('span'))
    render.mockImplementationOnce(() => {
      throw new Error('render failed')
    })
    const { plugin, dispose } = mountPlugins(() => [
      { id: 'probe', name: 'Probe', render },
    ])
    const el = document.createElement('div')
    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()
    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()

    expect(render).toHaveBeenCalledTimes(2)
    expect(el.childNodes).toHaveLength(1)

    dispose()
  })

  it('should render the plugin pane again with the same prop values after an update throws', () => {
    let failNext = false
    const render = vi.fn<
      (el: HTMLElement, props: TanStackDevtoolsPluginProps) => Node
    >((_el, { theme }) => {
      if (failNext) {
        failNext = false
        throw new Error('update failed')
      }
      const span = document.createElement('span')
      span.textContent = theme
      return span
    })
    const { plugin, dispose } = mountPlugins(() => [
      { id: 'probe', name: 'Probe', render },
    ])
    const el = document.createElement('div')
    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()
    failNext = true
    plugin().render(el, { theme: 'light', devtoolsOpen: true })
    flush()
    expect(render).toHaveBeenCalledTimes(2)
    plugin().render(el, { theme: 'light', devtoolsOpen: true })
    flush()

    expect(el.textContent).toBe('light')

    dispose()
  })

  it('should render the plugin pane again with the same prop values after a nested read throws', () => {
    let failOn: string | undefined
    const { plugin, dispose } = mountPlugins(() => [
      {
        id: 'probe',
        name: 'Probe',
        render: (_el, props) => () => {
          if (props.theme === failOn) {
            failOn = undefined
            throw new Error('update failed')
          }
          return props.theme
        },
      },
    ])
    const el = document.createElement('div')
    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()
    failOn = 'light'
    plugin().render(el, { theme: 'light', devtoolsOpen: true })
    flush()
    plugin().render(el, { theme: 'light', devtoolsOpen: true })
    flush()

    expect(el.textContent).toBe('light')

    dispose()
  })

  it('should keep updating after an effect in the plugin pane throws', () => {
    let failOn: string | undefined
    const { plugin, dispose } = mountPlugins(() => [
      {
        id: 'probe',
        name: 'Probe',
        render: (_el, props) => {
          const span = document.createElement('span')
          // Like a JSX expression: a render effect that reads a prop.
          renderEffect(
            () => {
              if (props.theme === failOn) {
                failOn = undefined
                throw new Error('effect failed')
              }
              return props.theme
            },
            (theme) => {
              span.textContent = theme
            },
          )
          return span
        },
      },
    ])
    const el = document.createElement('div')
    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()
    failOn = 'light'
    plugin().render(el, { theme: 'light', devtoolsOpen: true })
    flush()
    plugin().render(el, { theme: 'light', devtoolsOpen: true })
    flush()

    expect(el.textContent).toBe('light')

    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()

    expect(el.textContent).toBe('dark')

    dispose()
  })

  it('should render the plugin pane again after an update throws inside another update', () => {
    let failOn: string | undefined
    const { plugin, dispose } = mountPlugins(() => [
      {
        id: 'probe',
        name: 'Probe',
        render: (_el, props) => () => {
          if (props.theme === failOn) {
            failOn = undefined
            throw new Error('update failed')
          }
          return props.theme
        },
      },
    ])
    const el = document.createElement('div')
    plugin().render(el, { theme: 'dark', devtoolsOpen: true })
    flush()
    failOn = 'light'
    // Solid 1 runs the update when the outer update ends, after `render`
    // returned. Solid 2 has no `batch`.
    inUpdate(() => plugin().render(el, { theme: 'light', devtoolsOpen: true }))
    flush()
    plugin().render(el, { theme: 'light', devtoolsOpen: true })
    flush()

    expect(el.textContent).toBe('light')

    dispose()
  })

  it('should throw from the title when its first render throws, so the shell can label it', () => {
    const error = new Error('render failed')
    const name = vi.fn<() => Node>(() => {
      throw error
    })
    const { plugin, dispose } = mountPlugins(() => [
      { id: 'probe', name, render: () => null },
    ])
    const heading = document.createElement('h3')
    const renderName = plugin().name as Exclude<
      TanStackDevtoolsPlugin['name'],
      string
    >

    expect(() =>
      renderName(heading, { theme: 'dark', devtoolsOpen: true }),
    ).toThrow(error)
    expect(heading.childNodes).toHaveLength(0)

    name.mockReturnValue(document.createElement('span'))
    renderName(heading, { theme: 'dark', devtoolsOpen: true })
    flush()

    expect(name).toHaveBeenCalledTimes(2)
    expect(heading.childNodes).toHaveLength(1)

    dispose()
  })

  it('should render a title again with the same prop values after an update throws', () => {
    let failNext = false
    const name = vi.fn<
      (el: HTMLElement, props: TanStackDevtoolsPluginProps) => Node
    >((_el, { theme }) => {
      if (failNext) {
        failNext = false
        throw new Error('update failed')
      }
      const span = document.createElement('span')
      span.textContent = theme
      return span
    })
    const { plugin, dispose } = mountPlugins(() => [
      { id: 'probe', name, render: () => null },
    ])
    const heading = document.createElement('h3')
    const renderName = plugin().name as Exclude<
      TanStackDevtoolsPlugin['name'],
      string
    >
    renderName(heading, { theme: 'dark', devtoolsOpen: true })
    flush()
    failNext = true
    renderName(heading, { theme: 'light', devtoolsOpen: true })
    flush()
    expect(name).toHaveBeenCalledTimes(2)
    // The title keeps its last label, so the strip entry is not left empty.
    expect(heading.textContent).toBe('dark')
    renderName(heading, { theme: 'light', devtoolsOpen: true })
    flush()

    expect(heading.textContent).toBe('light')

    dispose()
  })

  it('should update the props of a rendered title in place when a value changes', () => {
    let theme: (() => string) | undefined
    const name = vi.fn<
      (el: HTMLElement, props: TanStackDevtoolsPluginProps) => Node
    >((_el, props) => {
      theme = createMemo(() => props.theme)
      return document.createElement('span')
    })
    const { plugin, dispose } = mountPlugins(() => [
      { id: 'probe', name, render: () => null },
    ])
    const heading = document.createElement('h3')
    const renderName = plugin().name as Exclude<
      TanStackDevtoolsPlugin['name'],
      string
    >
    renderName(heading, { theme: 'dark', devtoolsOpen: true })
    flush()
    const node = heading.firstChild
    renderName(heading, { theme: 'light', devtoolsOpen: true })
    flush()

    expect(name).toHaveBeenCalledTimes(1)
    expect(heading.firstChild).toBe(node)
    expect(theme!()).toBe('light')

    dispose()
  })
})
