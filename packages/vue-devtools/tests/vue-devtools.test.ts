import {
  PLUGIN_CONTAINER_ID,
  PLUGIN_TITLE_CONTAINER_ID,
  TanStackDevtoolsCore,
} from '@tanstack/devtools'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createApp,
  defineComponent,
  h,
  nextTick,
  onMounted,
  onUnmounted,
  shallowRef,
} from 'vue'
import { TanStackDevtools } from '../src'
import type {
  TanStackDevtoolsConfig,
  TanStackDevtoolsPlugin,
} from '@tanstack/devtools'
import type { App } from 'vue'

const Probe = defineComponent({
  props: {
    theme: { type: String, default: undefined },
    devtoolsOpen: { type: Boolean, default: undefined },
    label: { type: String, default: undefined },
  },
  setup(props) {
    return () =>
      h(
        'span',
        { 'data-testid': 'probe' },
        JSON.stringify({
          theme: props.theme,
          devtoolsOpen: props.devtoolsOpen,
          label: props.label,
        }),
      )
  },
})

function createTarget(id: string) {
  const el = document.createElement('div')
  el.setAttribute('id', id)
  document.body.appendChild(el)
  return el
}

function readProbe(el: HTMLElement) {
  return JSON.parse(el.querySelector('[data-testid="probe"]')!.textContent)
}

describe('TanStackDevtools', () => {
  let app: App
  let root: HTMLElement
  let plugins: Array<TanStackDevtoolsPlugin>

  beforeEach(() => {
    plugins = []
    vi.spyOn(TanStackDevtoolsCore.prototype, 'setConfig').mockImplementation(
      (init) => {
        plugins = init.plugins ?? []
      },
    )
    vi.spyOn(TanStackDevtoolsCore.prototype, 'mount').mockImplementation(
      () => {},
    )
    vi.spyOn(TanStackDevtoolsCore.prototype, 'unmount').mockImplementation(
      () => {},
    )
    root = document.createElement('div')
    document.body.appendChild(root)
  })

  afterEach(() => {
    app.unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('should spread the core plugin props into the plugin component', async () => {
    app = createApp(TanStackDevtools, {
      plugins: [{ id: 'probe', name: 'Probe', component: Probe }],
    })
    app.mount(root)

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await nextTick()

    expect(readProbe(target)).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: true,
    })
  })

  it('should let user props override the core plugin props', async () => {
    app = createApp(TanStackDevtools, {
      plugins: [
        {
          id: 'probe',
          name: 'Probe',
          component: Probe,
          props: { theme: 'light', label: 'custom' },
        },
      ],
    })
    app.mount(root)

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await nextTick()

    expect(readProbe(target)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
      label: 'custom',
    })
  })

  it('should render the plugin into a new pane element with the same id', async () => {
    app = createApp(TanStackDevtools, {
      plugins: [{ id: 'probe', name: 'Probe', component: Probe }],
    })
    app.mount(root)

    const first = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

    plugins[0]!.render(first, { theme: 'dark', devtoolsOpen: true })
    await nextTick()

    expect(readProbe(first)).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: true,
    })

    first.remove()
    plugins[0]!.destroy!('probe')
    const second = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(second, { theme: 'light', devtoolsOpen: true })
    await nextTick()

    expect(first.children).toHaveLength(0)
    expect(readProbe(second)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })
  })

  it('should render the plugin into a pane element of another document', async () => {
    app = createApp(TanStackDevtools, {
      plugins: [{ id: 'probe', name: 'Probe', component: Probe }],
    })
    app.mount(root)

    const popup = document.implementation.createHTMLDocument('popup')
    const target = popup.createElement('div')
    target.setAttribute('id', `${PLUGIN_CONTAINER_ID}-probe`)
    popup.body.appendChild(target)

    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await nextTick()

    expect(readProbe(target)).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: true,
    })
  })

  it('should update the props in place when rendering into the same pane element again', async () => {
    const mounted = vi.fn<() => void>()
    const Counted = defineComponent({
      props: Probe.props,
      setup(props, ctx) {
        onMounted(mounted)
        return Probe.setup!(props, ctx)
      },
    })
    app = createApp(TanStackDevtools, {
      plugins: [{ id: 'probe', name: 'Probe', component: Counted }],
    })
    app.mount(root)

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await nextTick()
    plugins[0]!.render(target, { theme: 'light', devtoolsOpen: false })
    await nextTick()

    expect(target.children).toHaveLength(1)
    expect(readProbe(target)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: false,
    })
    expect(mounted).toHaveBeenCalledTimes(1)
  })

  it('should keep every other pane mounted when rendering one pane again', async () => {
    const mounted = vi.fn<(id: string) => void>()
    const unmounted = vi.fn<(id: string) => void>()
    const counted = (id: string) =>
      defineComponent({
        props: Probe.props,
        setup(props, ctx) {
          onMounted(() => mounted(id))
          onUnmounted(() => unmounted(id))
          return Probe.setup!(props, ctx)
        },
      })
    app = createApp(TanStackDevtools, {
      plugins: [
        { id: 'first', name: 'First', component: counted('first') },
        { id: 'second', name: 'Second', component: counted('second') },
      ],
    })
    app.mount(root)

    const first = createTarget(`${PLUGIN_CONTAINER_ID}-first`)
    const second = createTarget(`${PLUGIN_CONTAINER_ID}-second`)

    plugins[0]!.render(first, { theme: 'dark', devtoolsOpen: true })
    plugins[1]!.render(second, { theme: 'dark', devtoolsOpen: true })
    await nextTick()
    plugins[0]!.render(first, { theme: 'light', devtoolsOpen: true })
    await nextTick()

    expect(first.children).toHaveLength(1)
    expect(second.children).toHaveLength(1)
    expect(readProbe(first)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })
    expect(readProbe(second)).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: true,
    })
    expect(mounted.mock.calls).toStrictEqual([['first'], ['second']])
    expect(unmounted).not.toHaveBeenCalled()
  })

  it('should spread the core plugin props into the title component', async () => {
    app = createApp(TanStackDevtools, {
      plugins: [{ id: 'probe', name: Probe, component: Probe }],
    })
    app.mount(root)

    const target = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    const name = plugins[0]!.name

    expect(name).toBeTypeOf('function')

    ;(name as Exclude<typeof name, string>)(target, {
      theme: 'dark',
      devtoolsOpen: false,
    })
    await nextTick()

    expect(readProbe(target)).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: false,
    })
  })

  it('should render the title into a new heading with the same id', async () => {
    app = createApp(TanStackDevtools, {
      plugins: [{ id: 'probe', name: Probe, component: Probe }],
    })
    app.mount(root)

    const name = plugins[0]!.name as Exclude<
      TanStackDevtoolsPlugin['name'],
      string
    >
    const first = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    name(first, { theme: 'dark', devtoolsOpen: false })
    await nextTick()

    // Opening the plugin removes its heading. Closing it creates a new one.
    first.remove()
    plugins[0]!.destroyTitle!(first)
    const second = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    name(second, { theme: 'light', devtoolsOpen: false })
    await nextTick()

    expect(first.children).toHaveLength(0)
    expect(readProbe(second)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: false,
    })
  })

  it('should unmount only the title of the heading passed to `destroyTitle`', async () => {
    const unmounted = vi.fn<() => void>()
    const Title = defineComponent({
      setup() {
        onUnmounted(unmounted)
        return () => h('span', 'Title')
      },
    })
    app = createApp(TanStackDevtools, {
      plugins: [{ id: 'probe', name: Title, component: Probe }],
    })
    app.mount(root)

    const name = plugins[0]!.name as Exclude<
      TanStackDevtoolsPlugin['name'],
      string
    >
    const first = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    name(first, { theme: 'dark', devtoolsOpen: false })
    await nextTick()

    // A replacement heading can be rendered before the old one is cleaned up.
    first.remove()
    const second = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    name(second, { theme: 'dark', devtoolsOpen: false })
    await nextTick()
    plugins[0]!.destroyTitle!(first)
    await nextTick()

    expect(unmounted).toHaveBeenCalledTimes(1)
    expect(first.children).toHaveLength(0)
    expect(second.textContent).toBe('Title')
  })

  it('should pass the `id` and `defaultOpen` of each plugin to the core', () => {
    app = createApp(TanStackDevtools, {
      plugins: [
        { id: 'open', name: 'Open', component: Probe, defaultOpen: true },
        { id: 'closed', name: 'Closed', component: Probe, defaultOpen: false },
        { id: 'unset', name: 'Unset', component: Probe },
      ],
    })
    app.mount(root)

    expect(
      plugins.map(({ id, defaultOpen }) => ({ id, defaultOpen })),
    ).toStrictEqual([
      { id: 'open', defaultOpen: true },
      { id: 'closed', defaultOpen: false },
      { id: 'unset', defaultOpen: undefined },
    ])
  })

  it('should pass removed `customTrigger` and `openSourceUrl` to `setConfig` as `undefined`', async () => {
    const config = shallowRef<Partial<TanStackDevtoolsConfig>>({
      customTrigger: () => {},
      openSourceUrl: (source) => source,
    })
    app = createApp({
      render: () => h(TanStackDevtools, { config: config.value }),
    })
    app.mount(root)

    config.value = {}
    await nextTick()

    const setConfig = vi.mocked(TanStackDevtoolsCore.prototype.setConfig)
    const lastConfig = setConfig.mock.lastCall![0].config!

    expect(Object.hasOwn(lastConfig, 'customTrigger')).toBe(true)
    expect(lastConfig.customTrigger).toBeUndefined()
    expect(Object.hasOwn(lastConfig, 'openSourceUrl')).toBe(true)
    expect(lastConfig.openSourceUrl).toBeUndefined()
  })
})
