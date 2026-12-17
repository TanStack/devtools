import '@angular/compiler'
import { Component, Input, createComponent } from '@angular/core'
import { SIGNAL } from '@angular/core/primitives/signals'
import { createApplication } from '@angular/platform-browser'
import {
  PLUGIN_CONTAINER_ID,
  PLUGIN_TITLE_CONTAINER_ID,
  TanStackDevtoolsCore,
} from '@tanstack/devtools'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TanStackDevtools } from '../src'
import type { ApplicationRef, ComponentRef } from '@angular/core'
import type { TanStackDevtoolsPlugin } from '@tanstack/devtools'
import type { TanStackDevtoolsAngularPlugin } from '../src'

// Components are compiled in JIT mode here, which can't see signal inputs, so
// the probe declares decorator inputs.
@Component({
  template: '<span data-testid="probe">{{ state }}</span>',
})
class Probe {
  @Input() theme: unknown
  @Input() devtoolsOpen: unknown
  @Input() label: unknown

  get state() {
    return JSON.stringify({
      theme: this.theme,
      devtoolsOpen: this.devtoolsOpen,
      label: this.label,
    })
  }
}

const onTitleDestroy = vi.fn<() => void>()

@Component({
  template: '<span data-testid="probe">{{ state }}</span>',
})
class TitleProbe extends Probe {
  ngOnDestroy() {
    onTitleDestroy()
  }
}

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
  let appRef: ApplicationRef
  let devtoolsRef: ComponentRef<TanStackDevtools>
  let plugins: Array<TanStackDevtoolsPlugin>

  async function renderDevtools(
    angularPlugins: Array<TanStackDevtoolsAngularPlugin>,
  ) {
    appRef = await createApplication()
    devtoolsRef = createComponent(TanStackDevtools, {
      environmentInjector: appRef.injector,
      hostElement: document.createElement('div'),
    })
    // JIT can't see the `plugins` signal input, so `setInput` can't reach it;
    // write the value to the input signal directly instead.
    const node = devtoolsRef.instance.plugins[SIGNAL]
    node.applyValueToInputSignal(node, angularPlugins)
    appRef.attachView(devtoolsRef.hostView)
    await appRef.whenStable()
  }

  beforeEach(() => {
    plugins = []
    onTitleDestroy.mockClear()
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
  })

  afterEach(() => {
    appRef.destroy()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('should spread the core plugin props into the plugin component', async () => {
    await renderDevtools([{ id: 'probe', name: 'Probe', render: Probe }])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })

    expect(readProbe(target)).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: true,
    })
  })

  it('should let user inputs override the core plugin props', async () => {
    await renderDevtools([
      {
        id: 'probe',
        name: 'Probe',
        render: Probe,
        inputs: { theme: 'light', label: 'custom' },
      },
    ])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })

    expect(readProbe(target)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
      label: 'custom',
    })
  })

  it('should spread the core plugin props into the title component', async () => {
    await renderDevtools([{ id: 'probe', name: Probe, render: Probe }])

    const target = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    const name = plugins[0]!.name

    expect(name).toBeTypeOf('function')

    ;(name as Exclude<typeof name, string>)(target, {
      theme: 'dark',
      devtoolsOpen: false,
    })

    expect(readProbe(target)).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: false,
    })
  })

  it('should let user inputs override the core plugin props in the title component', async () => {
    await renderDevtools([
      {
        id: 'probe',
        name: Probe,
        render: Probe,
        inputs: { theme: 'light', label: 'custom' },
      },
    ])

    const target = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    const name = plugins[0]!.name

    expect(name).toBeTypeOf('function')

    ;(name as Exclude<typeof name, string>)(target, {
      theme: 'dark',
      devtoolsOpen: true,
    })

    expect(readProbe(target)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
      label: 'custom',
    })
  })

  it('should update the title component in place when the title is rendered again into the same container', async () => {
    await renderDevtools([{ id: 'probe', name: TitleProbe, render: Probe }])

    const target = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    const name = plugins[0]!.name as Exclude<
      TanStackDevtoolsPlugin['name'],
      string
    >

    name(target, { theme: 'dark', devtoolsOpen: false })
    const probe = target.querySelector('[data-testid="probe"]')

    name(target, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(onTitleDestroy).not.toHaveBeenCalled()
    expect(target.querySelector('[data-testid="probe"]')).toBe(probe)
    expect(readProbe(target)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })
  })

  it('should destroy the previous title component when the title is rendered into a new container with the same id', async () => {
    await renderDevtools([{ id: 'probe', name: TitleProbe, render: Probe }])

    const name = plugins[0]!.name as Exclude<
      TanStackDevtoolsPlugin['name'],
      string
    >

    const firstTarget = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    name(firstTarget, { theme: 'dark', devtoolsOpen: true })
    firstTarget.remove()

    expect(onTitleDestroy).not.toHaveBeenCalled()

    const secondTarget = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    name(secondTarget, { theme: 'dark', devtoolsOpen: false })

    expect(onTitleDestroy).toHaveBeenCalledTimes(1)
  })

  it('should destroy the title component when its heading is passed to `destroyTitle`', async () => {
    await renderDevtools([{ id: 'probe', name: TitleProbe, render: Probe }])

    const target = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    const name = plugins[0]!.name as Exclude<
      TanStackDevtoolsPlugin['name'],
      string
    >
    name(target, { theme: 'dark', devtoolsOpen: false })
    target.remove()

    plugins[0]!.destroyTitle!(target)

    expect(onTitleDestroy).toHaveBeenCalledTimes(1)

    // A title rendered again into a new heading is a new component.
    const nextTarget = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    name(nextTarget, { theme: 'light', devtoolsOpen: false })
    await appRef.whenStable()

    expect(readProbe(nextTarget)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: false,
    })
  })

  it('should keep the title component of a replacement heading when the old heading is passed to `destroyTitle`', async () => {
    await renderDevtools([{ id: 'probe', name: TitleProbe, render: Probe }])

    const name = plugins[0]!.name as Exclude<
      TanStackDevtoolsPlugin['name'],
      string
    >
    const firstTarget = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    name(firstTarget, { theme: 'dark', devtoolsOpen: true })
    firstTarget.remove()
    const secondTarget = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    name(secondTarget, { theme: 'dark', devtoolsOpen: false })

    expect(onTitleDestroy).toHaveBeenCalledTimes(1)

    plugins[0]!.destroyTitle!(firstTarget)
    await appRef.whenStable()

    expect(onTitleDestroy).toHaveBeenCalledTimes(1)
    expect(readProbe(secondTarget)).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: false,
    })
  })

  it('should replace the title component by container id when the plugin has no id', async () => {
    await renderDevtools([{ name: TitleProbe, render: Probe }])

    const name = plugins[0]!.name as Exclude<
      TanStackDevtoolsPlugin['name'],
      string
    >

    const firstTarget = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-generated`)
    name(firstTarget, { theme: 'dark', devtoolsOpen: true })
    firstTarget.remove()

    const secondTarget = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-generated`)
    name(secondTarget, { theme: 'dark', devtoolsOpen: false })

    expect(onTitleDestroy).toHaveBeenCalledTimes(1)
  })

  it('should pass removed `customTrigger` and `openSourceUrl` to `setConfig` as `undefined`', async () => {
    await renderDevtools([])

    // JIT can't see the `config` signal input either, so write it directly.
    const node = devtoolsRef.instance.config[SIGNAL]
    node.applyValueToInputSignal(node, {
      customTrigger: () => {},
      openSourceUrl: (source) => source,
    })
    await appRef.whenStable()

    node.applyValueToInputSignal(node, {})
    await appRef.whenStable()

    const setConfig = vi.mocked(TanStackDevtoolsCore.prototype.setConfig)
    const config = setConfig.mock.lastCall![0].config!

    expect(Object.hasOwn(config, 'customTrigger')).toBe(true)
    expect(config.customTrigger).toBeUndefined()
    expect(Object.hasOwn(config, 'openSourceUrl')).toBe(true)
    expect(config.openSourceUrl).toBeUndefined()
  })
})
