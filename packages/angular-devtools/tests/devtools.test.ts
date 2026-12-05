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
})
