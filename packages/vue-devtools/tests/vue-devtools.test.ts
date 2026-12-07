import {
  PLUGIN_CONTAINER_ID,
  PLUGIN_TITLE_CONTAINER_ID,
  TanStackDevtoolsCore,
} from '@tanstack/devtools'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, shallowRef } from 'vue'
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
