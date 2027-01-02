import '@angular/compiler'
import {
  Component,
  Input,
  createComponent,
  effect,
  input,
  signal,
} from '@angular/core'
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
import type {
  TanStackDevtoolsAngularFunctionalComponent,
  TanStackDevtoolsAngularPlugin,
  TanStackDevtoolsAngularPluginRenderFn,
} from '../src'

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

const onInitProbeInit = vi.fn<(theme: unknown) => void>()

@Component({
  template: '<span data-testid="probe">{{ theme }}</span>',
})
class InitProbe {
  @Input() theme: unknown

  ngOnInit() {
    onInitProbeInit(this.theme)
  }
}

const onRequiredProbeInit = vi.fn<(theme: unknown) => void>()

@Component({
  template: '<span data-testid="probe">{{ theme() }}</span>',
})
class RequiredProbe {
  // JIT sees a signal input only through a decorator that marks it as one.
  @Input({ required: true, isSignal: true } as Input)
  readonly theme = input.required<string>()

  ngOnInit() {
    onRequiredProbeInit(this.theme())
  }
}

const onThrowingProbeCreate = vi.fn<() => void>()
const onThrowingProbeDestroy = vi.fn<() => void>()

@Component({ template: '' })
class ThrowingProbe {
  constructor() {
    onThrowingProbeCreate()
  }

  ngOnInit() {
    throw new Error('ThrowingProbe failed')
  }

  ngOnDestroy() {
    onThrowingProbeDestroy()
  }
}

// Mounts a node before it throws, so a host element left behind would show.
const throwingFunctionalComponent: TanStackDevtoolsAngularFunctionalComponent =
  (_inputs, hostElement) => {
    hostElement.append('partial')
    throw new Error('functional component failed')
  }

// What a lazy `render` can resolve to, each failing in its first render.
const throwingLazyResults: Array<
  [name: string, result: TanStackDevtoolsAngularPluginRenderFn, message: string]
> = [
  ['component class', ThrowingProbe, 'ThrowingProbe failed'],
  ['`default` export', { default: ThrowingProbe }, 'ThrowingProbe failed'],
  [
    'functional component',
    throwingFunctionalComponent,
    'functional component failed',
  ],
]

const onPaneDestroy = vi.fn<() => void>()

@Component({
  template: '<span data-testid="probe">{{ state }}</span>',
})
class PaneProbe extends Probe {
  ngOnDestroy() {
    onPaneDestroy()
  }
}

// Inputs with an alias. `palette` takes the plugin prop `theme` by its alias,
// and `devtoolsOpen` by the name of its property.
@Component({
  template: '<span data-testid="probe">{{ state }}</span>',
})
class AliasProbe {
  @Input({ alias: 'text' }) label: unknown
  @Input({ alias: 'theme' }) palette: unknown
  @Input({ alias: 'open' }) devtoolsOpen: unknown

  get state() {
    return JSON.stringify({
      label: this.label,
      palette: this.palette,
      devtoolsOpen: this.devtoolsOpen,
    })
  }

  ngOnDestroy() {
    onPaneDestroy()
  }
}

@Component({
  template: '<span data-testid="probe">{{ state }}</span>',
})
class SignalAliasProbe {
  // JIT sees a signal input only through a decorator that marks it as one.
  @Input({ alias: 'text', isSignal: true } as Input)
  readonly label = input<unknown>('initial', { alias: 'text' })

  get state() {
    return JSON.stringify({ label: this.label() })
  }
}

// The alias of `first` is the name of the property of `second`.
@Component({
  template: '<span data-testid="probe">{{ state }}</span>',
})
class SwappedAliasProbe {
  @Input({ alias: 'second' }) first: unknown
  @Input({ alias: 'third' }) second: unknown

  get state() {
    return JSON.stringify({ first: this.first, second: this.second })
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

// Plugins can set their own host element id.
@Component({
  template: '<span data-testid="probe">{{ state }}</span>',
  host: { id: 'custom-pane-id' },
})
class CustomIdPaneProbe extends PaneProbe {}

@Component({
  template: '<span data-testid="probe">{{ state }}</span>',
  host: { id: 'custom-title-id' },
})
class CustomIdTitleProbe extends TitleProbe {}

// Host bindings that would overwrite the core's container if it were the host.
@Component({
  template: '<span data-testid="probe">{{ state }}</span>',
  host: { class: 'host-probe', style: 'display: none', 'data-host-probe': '' },
})
class HostBindingPaneProbe extends PaneProbe {}

@Component({
  template: '<span data-testid="probe">{{ state }}</span>',
  host: { class: 'host-probe', style: 'display: none', 'data-host-probe': '' },
})
class HostBindingTitleProbe extends TitleProbe {}

function createTarget(id: string) {
  const el = document.createElement('div')
  el.setAttribute('id', id)
  document.body.appendChild(el)
  return el
}

// A container with the attributes the core gives it.
function createCoreTarget(id: string) {
  const el = createTarget(id)
  el.className = 'core-container'
  el.style.position = 'absolute'
  return el
}

// Compares the container's own attributes, without its children.
function expectCoreTarget(el: HTMLElement, id: string) {
  expect((el.cloneNode(false) as HTMLElement).outerHTML).toBe(
    `<div id="${id}" class="core-container" style="position: absolute;"></div>`,
  )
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

  async function setPlugins(
    angularPlugins: Array<TanStackDevtoolsAngularPlugin>,
  ) {
    const node = devtoolsRef.instance.plugins[SIGNAL]
    node.applyValueToInputSignal(node, angularPlugins)
    await appRef.whenStable()
  }

  beforeEach(() => {
    plugins = []
    onTitleDestroy.mockClear()
    onPaneDestroy.mockClear()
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

  it('should set the inputs before the plugin component is initialized', async () => {
    onInitProbeInit.mockClear()
    await renderDevtools([{ id: 'probe', name: 'Probe', render: InitProbe }])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })

    expect(onInitProbeInit).toHaveBeenCalledTimes(1)
    expect(onInitProbeInit).toHaveBeenCalledWith('dark')
  })

  it('should set a required signal input before the plugin component is initialized', async () => {
    onRequiredProbeInit.mockClear()
    await renderDevtools([
      { id: 'probe', name: 'Probe', render: RequiredProbe },
    ])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

    expect(() =>
      plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true }),
    ).not.toThrow()
    expect(onRequiredProbeInit).toHaveBeenCalledTimes(1)
    expect(onRequiredProbeInit).toHaveBeenCalledWith('dark')
    expect(target.textContent).toBe('dark')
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

  it('should resolve function inputs and update the plugin component when the signals they read change', async () => {
    const label = signal('first')

    await renderDevtools([
      {
        id: 'probe',
        name: 'Probe',
        render: Probe,
        inputs: () => ({ label: label() }),
      },
    ])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })

    expect(readProbe(target)).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: true,
      label: 'first',
    })

    label.set('second')
    await appRef.whenStable()

    expect(readProbe(target)).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: true,
      label: 'second',
    })
  })

  it('should pass resolved function inputs to a functional component', async () => {
    const label = signal('first')
    let readInputs: () => Record<string, unknown> = () => ({})

    await renderDevtools([
      {
        id: 'probe',
        name: 'Probe',
        render: () => (inputs) => {
          readInputs = inputs
          return () => {}
        },
        inputs: () => ({ label: label() }),
      },
    ])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()

    expect(readInputs()).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: true,
      label: 'first',
    })

    label.set('second')

    expect(readInputs()).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: true,
      label: 'second',
    })
  })

  it('should update the plugin component in place when the plugin is rendered again into the same container', async () => {
    await renderDevtools([{ id: 'probe', name: 'Probe', render: PaneProbe }])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    const probe = target.querySelector('[data-testid="probe"]')

    plugins[0]!.render(target, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(onPaneDestroy).not.toHaveBeenCalled()
    expect(target.querySelector('[data-testid="probe"]')).toBe(probe)
    expect(readProbe(target)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })

    plugins[0]!.destroy!('probe')

    expect(onPaneDestroy).toHaveBeenCalledTimes(1)
  })

  it('should update the plugin component in place when an async render function is rendered again into the same container', async () => {
    await renderDevtools([
      {
        id: 'probe',
        name: 'Probe',
        render: () => Promise.resolve({ default: PaneProbe }),
      },
    ])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    plugins[0]!.render(target, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()
    const probe = target.querySelector('[data-testid="probe"]')

    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: false })
    await appRef.whenStable()

    expect(onPaneDestroy).not.toHaveBeenCalled()
    expect(target.querySelector('[data-testid="probe"]')).toBe(probe)
    expect(readProbe(target)).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: false,
    })

    plugins[0]!.destroy!('probe')

    expect(onPaneDestroy).toHaveBeenCalledTimes(1)
  })

  it('should mount a functional component once and pass it the latest inputs when it is rendered again into the same container', async () => {
    const mount = vi.fn<(theme: unknown) => void>()
    const unmount = vi.fn<() => void>()
    let readInputs: () => Record<string, unknown> = () => ({})

    await renderDevtools([
      {
        id: 'probe',
        name: 'Probe',
        render: () => (inputs) => {
          readInputs = inputs
          mount(inputs().theme)
          return unmount
        },
      },
    ])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    plugins[0]!.render(target, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(mount).toHaveBeenCalledTimes(1)
    expect(readInputs()).toStrictEqual({ theme: 'light', devtoolsOpen: true })

    plugins[0]!.destroy!('probe')

    expect(unmount).toHaveBeenCalledTimes(1)
  })

  it('should destroy the previous plugin component when the plugin is rendered into a new container with the same id', async () => {
    await renderDevtools([{ id: 'probe', name: 'Probe', render: PaneProbe }])

    const firstTarget = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(firstTarget, { theme: 'dark', devtoolsOpen: true })
    firstTarget.remove()

    expect(onPaneDestroy).not.toHaveBeenCalled()

    const secondTarget = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(secondTarget, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(onPaneDestroy).toHaveBeenCalledTimes(1)
    expect(readProbe(secondTarget)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })
  })

  it('should not mount an async render function into a container that was replaced while it was pending', async () => {
    await renderDevtools([
      {
        id: 'probe',
        name: 'Probe',
        render: () => Promise.resolve(PaneProbe),
      },
    ])

    const firstTarget = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(firstTarget, { theme: 'dark', devtoolsOpen: true })
    firstTarget.remove()
    const secondTarget = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(secondTarget, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(firstTarget.querySelector('[data-testid="probe"]')).toBeNull()
    expect(readProbe(secondTarget)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })

    plugins[0]!.destroy!('probe')

    expect(onPaneDestroy).toHaveBeenCalledTimes(1)
  })

  it('should keep the container id and update and destroy the plugin component when it sets the id of its host element', async () => {
    await renderDevtools([
      { id: 'probe', name: 'Probe', render: CustomIdPaneProbe },
    ])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })

    // The host element is mounted inside the container, so its id is its own.
    expect(target.id).toBe(`${PLUGIN_CONTAINER_ID}-probe`)
    expect(target.firstElementChild!.id).toBe('custom-pane-id')

    plugins[0]!.render(target, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(onPaneDestroy).not.toHaveBeenCalled()
    expect(readProbe(target)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })

    plugins[0]!.destroy!('probe')

    expect(onPaneDestroy).toHaveBeenCalledTimes(1)
  })

  it('should keep the container id and unmount a functional component when it sets the id of its host element', async () => {
    const mount = vi.fn<() => void>()
    const unmount = vi.fn<() => void>()

    await renderDevtools([
      {
        id: 'probe',
        name: 'Probe',
        render: () => (_inputs, hostElement) => {
          hostElement.id = 'custom-pane-id'
          mount()
          return unmount
        },
      },
    ])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()

    // The host element is mounted inside the container, so its id is its own.
    expect(target.id).toBe(`${PLUGIN_CONTAINER_ID}-probe`)
    expect(target.firstElementChild!.id).toBe('custom-pane-id')

    plugins[0]!.render(target, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(mount).toHaveBeenCalledTimes(1)
    expect(unmount).not.toHaveBeenCalled()

    plugins[0]!.destroy!('probe')

    expect(unmount).toHaveBeenCalledTimes(1)
  })

  it('should destroy the previous plugin component that set the id of its host element when the plugin is rendered into a new container', async () => {
    await renderDevtools([
      { id: 'probe', name: 'Probe', render: CustomIdPaneProbe },
    ])

    const firstTarget = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(firstTarget, { theme: 'dark', devtoolsOpen: true })
    firstTarget.remove()

    const secondTarget = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(secondTarget, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(onPaneDestroy).toHaveBeenCalledTimes(1)
    expect(readProbe(secondTarget)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })

    plugins[0]!.destroy!('probe')

    expect(onPaneDestroy).toHaveBeenCalledTimes(2)
  })

  it('should keep the plugin component in its container when the `plugins` input changes', async () => {
    const plugin = { id: 'probe', name: 'Probe', render: PaneProbe }
    await renderDevtools([plugin])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    const probe = target.querySelector('[data-testid="probe"]')

    await setPlugins([plugin])
    // The core renders the pane again with the new plugin into the same container.
    plugins[0]!.render(target, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(onPaneDestroy).not.toHaveBeenCalled()
    expect(target.isConnected).toBe(true)
    expect(target.querySelector('[data-testid="probe"]')).toBe(probe)
    expect(readProbe(target)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })

    plugins[0]!.destroy!('probe')

    expect(onPaneDestroy).toHaveBeenCalledTimes(1)
  })

  it('should replace the plugin component in its container when the `plugins` input changes its `render` component', async () => {
    await renderDevtools([{ id: 'probe', name: 'Probe', render: PaneProbe }])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    const previous = target.querySelector('[data-testid="probe"]')

    await setPlugins([
      { id: 'probe', name: 'Probe', render: Probe, inputs: { label: 'b' } },
    ])
    plugins[0]!.render(target, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(onPaneDestroy).toHaveBeenCalledTimes(1)
    expect(target.isConnected).toBe(true)
    expect(target.querySelectorAll('[data-testid="probe"]')).toHaveLength(1)
    expect(target.querySelector('[data-testid="probe"]')).not.toBe(previous)
    expect(readProbe(target)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
      label: 'b',
    })
  })

  it('should pass the new inputs to the plugin component when the `plugins` input changes them', async () => {
    await renderDevtools([
      { id: 'probe', name: 'Probe', render: PaneProbe, inputs: { label: 'a' } },
    ])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })

    await setPlugins([
      { id: 'probe', name: 'Probe', render: PaneProbe, inputs: { label: 'b' } },
    ])
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()

    expect(onPaneDestroy).not.toHaveBeenCalled()
    expect(readProbe(target)).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: true,
      label: 'b',
    })
  })

  it('should reset the inputs that the `plugins` input no longer passes to the plugin component', async () => {
    await renderDevtools([
      { id: 'probe', name: 'Probe', render: PaneProbe, inputs: { label: 'a' } },
    ])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })

    await setPlugins([{ id: 'probe', name: 'Probe', render: PaneProbe }])
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()

    expect(onPaneDestroy).not.toHaveBeenCalled()
    expect(readProbe(target)).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: true,
    })
  })

  it.each([
    ['alias', 'text'],
    ['property name', 'label'],
  ])(
    'should pass an input with an alias to the plugin component by its %s',
    async (_, key) => {
      await renderDevtools([
        {
          id: 'probe',
          name: 'Probe',
          render: AliasProbe,
          inputs: { [key]: 'custom' },
        },
      ])

      const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

      plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })

      expect(readProbe(target)).toStrictEqual({
        label: 'custom',
        palette: 'dark',
        devtoolsOpen: true,
      })
    },
  )

  it.each([
    ['alias', 'text'],
    ['property name', 'label'],
  ])(
    'should update a signal input with an alias by its %s when the signals that function inputs read change',
    async (_, key) => {
      const label = signal('first')

      await renderDevtools([
        {
          id: 'probe',
          name: 'Probe',
          render: SignalAliasProbe,
          inputs: () => ({ [key]: label() }),
        },
      ])

      const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

      plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })

      expect(readProbe(target)).toStrictEqual({ label: 'first' })

      label.set('second')
      await appRef.whenStable()

      expect(readProbe(target)).toStrictEqual({ label: 'second' })
    },
  )

  it.each([
    ['alias', 'text'],
    ['property name', 'label'],
  ])(
    'should pass an input with an alias to a lazy plugin component by its %s',
    async (_, key) => {
      await renderDevtools([
        {
          id: 'probe',
          name: 'Probe',
          render: () => Promise.resolve({ default: AliasProbe }),
          inputs: { [key]: 'custom' },
        },
      ])

      const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

      plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
      await vi.waitFor(() =>
        expect(readProbe(target)).toStrictEqual({
          label: 'custom',
          palette: 'dark',
          devtoolsOpen: true,
        }),
      )
    },
  )

  it.each([
    ['alias', 'text'],
    ['property name', 'label'],
  ])(
    'should pass an input with an alias to the title component by its %s',
    async (_, key) => {
      await renderDevtools([
        {
          id: 'probe',
          name: AliasProbe,
          render: Probe,
          inputs: { [key]: 'custom' },
        },
      ])

      const target = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
      const name = plugins[0]!.name as Exclude<
        TanStackDevtoolsPlugin['name'],
        string
      >

      name(target, { theme: 'dark', devtoolsOpen: true })

      expect(readProbe(target)).toStrictEqual({
        label: 'custom',
        palette: 'dark',
        devtoolsOpen: true,
      })
    },
  )

  it.each([
    ['alias first', { text: 'alias', label: 'property' }],
    ['property name first', { label: 'property', text: 'alias' }],
  ])(
    'should prefer the alias of an input when both of its names are passed, %s',
    async (_, inputs) => {
      await renderDevtools([
        { id: 'probe', name: 'Probe', render: AliasProbe, inputs },
      ])

      const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

      plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })

      expect(readProbe(target)).toMatchObject({ label: 'alias' })
    },
  )

  it('should not pass the alias of an input to another input with a property of that name', async () => {
    await renderDevtools([
      {
        id: 'probe',
        name: 'Probe',
        render: SwappedAliasProbe,
        inputs: { second: 'a' },
      },
    ])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })

    expect(readProbe(target)).toStrictEqual({ first: 'a' })

    await setPlugins([
      {
        id: 'probe',
        name: 'Probe',
        render: SwappedAliasProbe,
        inputs: { first: 'b', third: 'c' },
      },
    ])
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()

    expect(readProbe(target)).toStrictEqual({ first: 'b', second: 'c' })
  })

  it.each([
    ['alias', 'property name', 'text', 'label'],
    ['property name', 'alias', 'label', 'text'],
  ])(
    'should keep the value of an input when the `plugins` input passes it by its %s and then by its %s, and reset it when it is no longer passed',
    async (_from, _to, from, to) => {
      const render = async (inputs: Record<string, unknown>) => {
        await setPlugins([
          { id: 'probe', name: 'Probe', render: AliasProbe, inputs },
        ])
        plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
        await appRef.whenStable()
      }
      await renderDevtools([])
      const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)

      await render({ [from]: 'a' })
      expect(readProbe(target)).toMatchObject({ label: 'a' })

      await render({ [to]: 'a' })
      expect(readProbe(target)).toMatchObject({ label: 'a' })

      await render({ [from]: 'b' })
      expect(readProbe(target)).toMatchObject({ label: 'b' })

      await render({})
      expect(readProbe(target)).toStrictEqual({
        palette: 'dark',
        devtoolsOpen: true,
      })
      expect(onPaneDestroy).not.toHaveBeenCalled()
    },
  )

  it.each([
    ['alias', { theme: 'custom', open: 'custom' }],
    ['property name', { palette: 'custom', devtoolsOpen: 'custom' }],
  ])(
    'should let user inputs override the core plugin props of inputs with an alias by their %s, and follow the core again when they are no longer passed',
    async (_, overrides) => {
      const inputs = signal<Record<string, unknown>>(overrides)

      await renderDevtools([
        {
          id: 'probe',
          name: 'Probe',
          render: AliasProbe,
          inputs: () => inputs(),
        },
      ])

      const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
      plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })

      expect(readProbe(target)).toStrictEqual({
        palette: 'custom',
        devtoolsOpen: 'custom',
      })

      inputs.set({})
      await appRef.whenStable()

      expect(readProbe(target)).toStrictEqual({
        palette: 'dark',
        devtoolsOpen: true,
      })

      plugins[0]!.render(target, { theme: 'light', devtoolsOpen: false })
      await appRef.whenStable()

      expect(readProbe(target)).toStrictEqual({
        palette: 'light',
        devtoolsOpen: false,
      })
    },
  )

  it('should remove the plugin component but keep its container when the `plugins` input sets its `render` to `null`', async () => {
    await renderDevtools([{ id: 'probe', name: 'Probe', render: PaneProbe }])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })

    await setPlugins([{ id: 'probe', name: 'Probe', render: null }])
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()

    expect(onPaneDestroy).toHaveBeenCalledTimes(1)
    expect(target.isConnected).toBe(true)
    expect(target.querySelector('[data-testid="probe"]')).toBeNull()
  })

  it('should not mount a plugin component again after its first render threw', async () => {
    onThrowingProbeCreate.mockClear()
    await renderDevtools([
      { id: 'probe', name: 'Probe', render: ThrowingProbe },
    ])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    expect(() =>
      plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true }),
    ).toThrow('ThrowingProbe failed')
    plugins[0]!.render(target, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(onThrowingProbeCreate).toHaveBeenCalledTimes(1)
  })

  it('should leave no host element in its container when the first render of the plugin component threw and the `plugins` input sets its `render` to `null`', async () => {
    await renderDevtools([
      { id: 'probe', name: 'Probe', render: ThrowingProbe },
    ])

    const target = createCoreTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    expect(() =>
      plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true }),
    ).toThrow('ThrowingProbe failed')
    expect(target.children).toHaveLength(0)

    await setPlugins([{ id: 'probe', name: 'Probe', render: null }])
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()

    expectCoreTarget(target, `${PLUGIN_CONTAINER_ID}-probe`)
    expect(target.children).toHaveLength(0)
  })

  it('should mount only the new plugin component in its container when the first render of the previous one threw and the `plugins` input changes its `render` component', async () => {
    await renderDevtools([
      { id: 'probe', name: 'Probe', render: ThrowingProbe },
    ])

    const target = createCoreTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    expect(() =>
      plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true }),
    ).toThrow('ThrowingProbe failed')

    await setPlugins([{ id: 'probe', name: 'Probe', render: PaneProbe }])
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()

    expectCoreTarget(target, `${PLUGIN_CONTAINER_ID}-probe`)
    expect(target.children).toHaveLength(1)
    expect(
      target.firstElementChild!.querySelector('[data-testid="probe"]'),
    ).not.toBeNull()
  })

  it('should leave no host element in its heading when the first render of the title component threw', async () => {
    await renderDevtools([{ id: 'probe', name: ThrowingProbe, render: Probe }])

    const target = createCoreTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    const nameOf = () =>
      plugins[0]!.name as Exclude<TanStackDevtoolsPlugin['name'], string>
    expect(() =>
      nameOf()(target, { theme: 'dark', devtoolsOpen: true }),
    ).toThrow('ThrowingProbe failed')
    expect(target.children).toHaveLength(0)

    await setPlugins([{ id: 'probe', name: TitleProbe, render: Probe }])
    nameOf()(target, { theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()

    expectCoreTarget(target, `${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    expect(target.children).toHaveLength(1)
  })

  it('should call an async render function again when it rejected', async () => {
    let calls = 0
    // An arrow function, which has no prototype, so it isn't a component class.
    const render = () => {
      calls++
      return calls === 1
        ? Promise.reject(new Error('chunk failed to load'))
        : Promise.resolve(PaneProbe)
    }
    await renderDevtools([{ id: 'probe', name: 'Probe', render }])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()
    expect(consoleError).toHaveBeenCalledWith(
      expect.stringContaining('Failed to render the pane'),
      expect.objectContaining({ message: 'chunk failed to load' }),
    )
    consoleError.mockRestore()
    expect(target.querySelector('[data-testid="probe"]')).toBeNull()

    plugins[0]!.render(target, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(calls).toBe(2)
    expect(readProbe(target)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })
  })

  it('should call an async render function again when it resolved to nothing', async () => {
    let component: typeof PaneProbe | null = null
    let calls = 0
    // An arrow function, which has no prototype, so it isn't a component class.
    const render = () => {
      calls++
      return Promise.resolve(component)
    }
    await renderDevtools([{ id: 'probe', name: 'Probe', render }])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()
    expect(target.querySelector('[data-testid="probe"]')).toBeNull()

    component = PaneProbe
    plugins[0]!.render(target, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(calls).toBe(2)
    expect(readProbe(target)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })
  })

  it.each(throwingLazyResults)(
    'should mount the new plugin component when the first render of a lazy %s threw and the `plugins` input changes its `render` function',
    async (_name, result, message) => {
      await renderDevtools([
        { id: 'probe', name: 'Probe', render: () => Promise.resolve(result) },
      ])

      const target = createCoreTarget(`${PLUGIN_CONTAINER_ID}-probe`)
      const consoleError = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {})
      plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
      await appRef.whenStable()

      expect(target.childNodes).toHaveLength(0)
      expect(consoleError).toHaveBeenCalledTimes(1)
      expect(consoleError).toHaveBeenCalledWith(
        `[@tanstack-devtools/angular] Failed to render the pane in "${PLUGIN_CONTAINER_ID}-probe"`,
        expect.objectContaining({ message }),
      )

      await setPlugins([
        {
          id: 'probe',
          name: 'Probe',
          render: () => Promise.resolve(PaneProbe),
        },
      ])
      plugins[0]!.render(target, { theme: 'light', devtoolsOpen: true })
      await appRef.whenStable()

      expectCoreTarget(target, `${PLUGIN_CONTAINER_ID}-probe`)
      expect(target.children).toHaveLength(1)
      expect(readProbe(target)).toStrictEqual({
        theme: 'light',
        devtoolsOpen: true,
      })
      expect(consoleError).toHaveBeenCalledTimes(1)
    },
  )

  it.each(throwingLazyResults)(
    'should try a lazy %s once per render and leave no host element while its first render keeps throwing',
    async (_name, result) => {
      const render = vi.fn<() => Promise<typeof result>>(() =>
        Promise.resolve(result),
      )
      await renderDevtools([
        // Wrapped in an arrow function: a mock has a prototype, so it would be
        // taken for a component class.
        { id: 'probe', name: 'Probe', render: () => render() },
      ])

      const target = createCoreTarget(`${PLUGIN_CONTAINER_ID}-probe`)
      const consoleError = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {})
      for (const attempt of [1, 2, 3]) {
        plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
        await appRef.whenStable()

        expect(render).toHaveBeenCalledTimes(attempt)
        expect(consoleError).toHaveBeenCalledTimes(attempt)
        expect(target.childNodes).toHaveLength(0)
      }
    },
  )

  it('should destroy a lazy plugin component once when its first render threw', async () => {
    onThrowingProbeDestroy.mockClear()
    await renderDevtools([
      {
        id: 'probe',
        name: 'Probe',
        render: () => Promise.resolve(ThrowingProbe),
      },
    ])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()
    plugins[0]!.destroy!('probe')

    expect(onThrowingProbeDestroy).toHaveBeenCalledTimes(1)
  })

  it('should destroy the host element of a functional component once when it threw', async () => {
    await renderDevtools([
      {
        id: 'probe',
        name: 'Probe',
        render: () => throwingFunctionalComponent,
      },
    ])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const detachView = vi.spyOn(appRef, 'detachView')
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()

    expect(target.childNodes).toHaveLength(0)
    expect(detachView).toHaveBeenCalledTimes(1)

    plugins[0]!.destroy!('probe')

    expect(detachView).toHaveBeenCalledTimes(1)
  })

  it('should destroy the effects that a functional component created before it threw', async () => {
    const source = signal(0)
    const onEffect = vi.fn<(value: number) => void>()
    await renderDevtools([
      {
        id: 'probe',
        name: 'Probe',
        render: () => () => {
          effect(() => onEffect(source()))
          throw new Error('functional component failed')
        },
      },
    ])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const theme of ['dark', 'light'] as const) {
      plugins[0]!.render(target, { theme, devtoolsOpen: true })
      await appRef.whenStable()
    }
    onEffect.mockClear()

    source.set(1)
    await appRef.whenStable()

    expect(onEffect).not.toHaveBeenCalled()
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

  it('should resolve function inputs and update the title component when the signals they read change', async () => {
    const label = signal('first')

    await renderDevtools([
      {
        id: 'probe',
        name: Probe,
        render: Probe,
        inputs: () => ({ label: label() }),
      },
    ])

    const target = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    const name = plugins[0]!.name as Exclude<
      TanStackDevtoolsPlugin['name'],
      string
    >

    name(target, { theme: 'dark', devtoolsOpen: true })

    expect(readProbe(target)).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: true,
      label: 'first',
    })

    label.set('second')
    await appRef.whenStable()

    expect(readProbe(target)).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: true,
      label: 'second',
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

  it('should keep the heading id and update and destroy the title component when it sets the id of its host element', async () => {
    await renderDevtools([
      { id: 'probe', name: CustomIdTitleProbe, render: Probe },
    ])

    const target = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    const name = plugins[0]!.name as Exclude<
      TanStackDevtoolsPlugin['name'],
      string
    >

    name(target, { theme: 'dark', devtoolsOpen: false })

    // The host element is mounted inside the heading, so its id is its own.
    expect(target.id).toBe(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    expect(target.firstElementChild!.id).toBe('custom-title-id')

    name(target, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(onTitleDestroy).not.toHaveBeenCalled()
    expect(target.querySelectorAll('[data-testid="probe"]')).toHaveLength(1)
    expect(readProbe(target)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })

    plugins[0]!.destroyTitle!(target)

    expect(onTitleDestroy).toHaveBeenCalledTimes(1)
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

  it('should keep the title component in its heading when the `plugins` input changes', async () => {
    const plugin = { id: 'probe', name: TitleProbe, render: Probe }
    await renderDevtools([plugin])

    const target = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    const nameOf = () =>
      plugins[0]!.name as Exclude<TanStackDevtoolsPlugin['name'], string>
    nameOf()(target, { theme: 'dark', devtoolsOpen: true })
    const probe = target.querySelector('[data-testid="probe"]')

    await setPlugins([plugin])
    nameOf()(target, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(onTitleDestroy).not.toHaveBeenCalled()
    expect(target.isConnected).toBe(true)
    expect(target.querySelector('[data-testid="probe"]')).toBe(probe)
    expect(readProbe(target)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })
  })

  it('should replace the title component in its heading when the `plugins` input changes its `name` component', async () => {
    await renderDevtools([{ id: 'probe', name: TitleProbe, render: Probe }])

    const target = createTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    const nameOf = () =>
      plugins[0]!.name as Exclude<TanStackDevtoolsPlugin['name'], string>
    nameOf()(target, { theme: 'dark', devtoolsOpen: true })
    const previous = target.querySelector('[data-testid="probe"]')

    await setPlugins([{ id: 'probe', name: Probe, render: Probe }])
    nameOf()(target, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(onTitleDestroy).toHaveBeenCalledTimes(1)
    expect(target.isConnected).toBe(true)
    expect(target.querySelectorAll('[data-testid="probe"]')).toHaveLength(1)
    expect(target.querySelector('[data-testid="probe"]')).not.toBe(previous)
    expect(readProbe(target)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })
  })

  it('should mount the plugin component inside its container without applying its host bindings to the container', async () => {
    await renderDevtools([
      { id: 'probe', name: 'Probe', render: HostBindingPaneProbe },
    ])

    const target = createCoreTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })

    expectCoreTarget(target, `${PLUGIN_CONTAINER_ID}-probe`)
    expect(target.children).toHaveLength(1)
    expect(target.firstElementChild!.classList).toContain('host-probe')
    expect(readProbe(target)).toStrictEqual({
      theme: 'dark',
      devtoolsOpen: true,
    })

    plugins[0]!.destroy!('probe')

    expect(onPaneDestroy).toHaveBeenCalledTimes(1)
    expect(target.isConnected).toBe(true)
    expect(target.children).toHaveLength(0)
    expectCoreTarget(target, `${PLUGIN_CONTAINER_ID}-probe`)
  })

  it('should leave no host bindings of the previous plugin component on its container when the `plugins` input changes its `render` component', async () => {
    await renderDevtools([
      { id: 'probe', name: 'Probe', render: HostBindingPaneProbe },
    ])

    const target = createCoreTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })

    await setPlugins([{ id: 'probe', name: 'Probe', render: Probe }])
    plugins[0]!.render(target, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(onPaneDestroy).toHaveBeenCalledTimes(1)
    expect(target.isConnected).toBe(true)
    expectCoreTarget(target, `${PLUGIN_CONTAINER_ID}-probe`)
    expect(target.children).toHaveLength(1)
    expect(target.querySelector('.host-probe')).toBeNull()
    expect(readProbe(target)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })
  })

  it('should leave no host bindings of the previous plugin component on its container when the `plugins` input sets its `render` to `null`', async () => {
    await renderDevtools([
      { id: 'probe', name: 'Probe', render: HostBindingPaneProbe },
    ])

    const target = createCoreTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })

    await setPlugins([{ id: 'probe', name: 'Probe', render: null }])
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()

    expect(onPaneDestroy).toHaveBeenCalledTimes(1)
    expect(target.isConnected).toBe(true)
    expectCoreTarget(target, `${PLUGIN_CONTAINER_ID}-probe`)
    expect(target.children).toHaveLength(0)
  })

  it('should leave no host bindings of the previous title component on its heading when the `plugins` input changes its `name` component', async () => {
    await renderDevtools([
      { id: 'probe', name: HostBindingTitleProbe, render: Probe },
    ])

    const target = createCoreTarget(`${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    const nameOf = () =>
      plugins[0]!.name as Exclude<TanStackDevtoolsPlugin['name'], string>
    nameOf()(target, { theme: 'dark', devtoolsOpen: true })

    expectCoreTarget(target, `${PLUGIN_TITLE_CONTAINER_ID}-probe`)

    await setPlugins([{ id: 'probe', name: Probe, render: Probe }])
    nameOf()(target, { theme: 'light', devtoolsOpen: true })
    await appRef.whenStable()

    expect(onTitleDestroy).toHaveBeenCalledTimes(1)
    expect(target.isConnected).toBe(true)
    expectCoreTarget(target, `${PLUGIN_TITLE_CONTAINER_ID}-probe`)
    expect(target.children).toHaveLength(1)
    expect(target.querySelector('.host-probe')).toBeNull()
    expect(readProbe(target)).toStrictEqual({
      theme: 'light',
      devtoolsOpen: true,
    })
  })

  it('should pass a functional component a host element inside its container', async () => {
    const hostElements: Array<HTMLElement> = []

    await renderDevtools([
      {
        id: 'probe',
        name: 'Probe',
        render: () => (_inputs, hostElement) => {
          hostElements.push(hostElement)
          return () => {}
        },
      },
    ])

    const target = createTarget(`${PLUGIN_CONTAINER_ID}-probe`)
    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()

    expect(hostElements).toHaveLength(1)
    expect(hostElements[0]).not.toBe(target)
    expect(hostElements[0]!.parentElement).toBe(target)
    // The host fills the container, so the mounted UI can size itself.
    const hostStyle = getComputedStyle(hostElements[0]!)
    expect(hostStyle.display).toBe('block')
    expect(hostStyle.height).toBe('100%')

    plugins[0]!.destroy!('probe')

    expect(hostElements[0]!.isConnected).toBe(false)
    expect(target.isConnected).toBe(true)
  })

  it('should let the host element of a functional component fill a container in another document', async () => {
    const hostElements: Array<HTMLElement> = []

    await renderDevtools([
      {
        id: 'probe',
        name: 'Probe',
        render: () => (_inputs, hostElement) => {
          hostElements.push(hostElement)
          return () => {}
        },
      },
    ])

    // The detached devtools render into a popup document, which only has the
    // styles copied into it when it opened.
    const frame = document.createElement('iframe')
    document.body.appendChild(frame)
    const popupDocument = frame.contentDocument!
    const target = popupDocument.createElement('div')
    target.id = `${PLUGIN_CONTAINER_ID}-probe`
    popupDocument.body.appendChild(target)

    plugins[0]!.render(target, { theme: 'dark', devtoolsOpen: true })
    await appRef.whenStable()

    expect(hostElements[0]!.parentElement).toBe(target)
    const hostStyle = frame.contentWindow!.getComputedStyle(hostElements[0]!)
    expect(hostStyle.display).toBe('block')
    expect(hostStyle.height).toBe('100%')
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
