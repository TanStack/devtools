import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  EnvironmentInjector,
  Injector,
  afterNextRender,
  computed,
  createComponent,
  effect,
  inject,
  input,
  reflectComponentType,
  runInInjectionContext,
  signal,
  untracked,
} from '@angular/core'
import { PLUGIN_CONTAINER_ID, TanStackDevtoolsCore } from '@tanstack/devtools'
import type { ComponentRef, Signal, Type, WritableSignal } from '@angular/core'
import type { TanStackDevtoolsPlugin } from '@tanstack/devtools'
import type {
  TanStackDevtoolsAngularFunctionalComponent,
  TanStackDevtoolsAngularInit,
  TanStackDevtoolsAngularPlugin,
  TanStackDevtoolsAngularPluginInputProps,
  TanStackDevtoolsAngularPluginInputs,
  TanStackDevtoolsAngularPluginRender,
} from './types'

@Component({
  standalone: true,
  template: '<ng-content></ng-content>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TanStackPluginView {}

@Component({
  selector: 'tanstack-devtools',
  standalone: true,
  template: '<ng-content/>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TanStackDevtools {
  readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef)

  readonly plugins = input<TanStackDevtoolsAngularInit['plugins']>([])
  readonly config = input<TanStackDevtoolsAngularInit['config']>()
  readonly eventBusConfig =
    input<TanStackDevtoolsAngularInit['eventBusConfig']>()

  readonly devtools = signal<TanStackDevtoolsCore | null>(null)
  #componentRefs: Array<ComponentRef<any>> = []
  // Title components by container id, so a re-render updates them in place.
  #titles = new Map<
    string,
    {
      element: HTMLElement
      props: WritableSignal<TanStackDevtoolsAngularPluginInputProps>
      inputs: WritableSignal<TanStackDevtoolsAngularPluginInputs | undefined>
    }
  >()
  // Pane components by container id, so a re-render updates them in place.
  #panes = new Map<
    string,
    {
      element: HTMLElement
      props: WritableSignal<TanStackDevtoolsAngularPluginInputProps>
      inputs: WritableSignal<TanStackDevtoolsAngularPluginInputs | undefined>
    }
  >()
  // The id each container had when it was first rendered into. A plugin can
  // change the id of its host element, which is the container itself, so look
  // it up by this id instead of the current one.
  #containerIds = new WeakMap<HTMLElement, string>()

  readonly #appRef = inject(ApplicationRef)
  readonly #injector = inject(EnvironmentInjector)
  readonly #viewInjector = inject(Injector)
  readonly #destroyRef = inject(DestroyRef)

  constructor() {
    afterNextRender(() => {
      const hostEl = this.elementRef.nativeElement

      const pluginsMap = this.getPluginsMap()

      const devtoolsCore = new TanStackDevtoolsCore({
        config: this.config(),
        eventBusConfig: this.eventBusConfig(),
        plugins: pluginsMap,
      })

      this.devtools.set(devtoolsCore)

      devtoolsCore.mount(hostEl)
    })

    effect(() => {
      const devtools = this.devtools()
      if (!devtools) {
        return
      }

      const plugins = this.plugins()
      const config = this.config()
      const eventBusConfig = this.eventBusConfig()

      // Don't destroy the plugin components here: each one's host element is
      // the core's container, and destroying a component removes its host from
      // the document. The core keeps the containers of plugins that stay and
      // renders into them again, which updates the components in place, and it
      // calls `destroy` and `destroyTitle` for the plugins that are gone.
      devtools.setConfig({
        // Always pass the function-valued keys, so removing one from `config`
        // clears it in the core instead of keeping the previous value.
        config: {
          ...config,
          customTrigger: config?.customTrigger,
          openSourceUrl: config?.openSourceUrl,
        },
        eventBusConfig,
        plugins: plugins?.map((p) => this.convertPlugin(p)) ?? [],
      })
    })

    this.#destroyRef.onDestroy(() => {
      this.#destroyAllComponents()
      const devtools = this.devtools()
      if (devtools) {
        devtools.unmount()
        this.devtools.set(null)
      }
    })
  }

  private getPluginsMap(): Array<TanStackDevtoolsPlugin> {
    const plugins = this.plugins()
    if (!plugins) return []

    return plugins.map((plugin) => this.convertPlugin(plugin))
  }

  private convertPlugin(
    plugin: TanStackDevtoolsAngularPlugin,
  ): TanStackDevtoolsPlugin {
    return {
      id: plugin.id,
      defaultOpen: plugin.defaultOpen,
      name:
        typeof plugin.name === 'string'
          ? plugin.name
          : (e, props) => {
              const containerId = this.#getContainerId(e)
              const title = this.#titles.get(containerId)

              // The core renders the title again whenever its props change:
              // update the existing component instead of creating another.
              if (title?.element === e) {
                title.props.set(props)
                title.inputs.set(plugin.inputs)
                return
              }

              // The container was recreated, so replace the previous title.
              if (title) this.#destroyComponentsInContainer(title.element)
              const signalProps =
                signal<TanStackDevtoolsAngularPluginInputProps>(props)
              const signalPluginInputs = signal(plugin.inputs)
              this.#titles.set(containerId, {
                element: e,
                props: signalProps,
                inputs: signalPluginInputs,
              })
              this.renderComponent(
                plugin.name as Type<any>,
                e,
                mergeInputs(signalProps, signalPluginInputs),
              )
            },
      destroyTitle: (heading) => {
        // A replacement heading with the same id can already own the entry.
        const containerId = this.#getContainerId(heading)
        if (this.#titles.get(containerId)?.element !== heading) return
        this.#titles.delete(containerId)
        this.#destroyComponentsInContainer(heading)
      },
      render: (e, props) => {
        if (!plugin.render) {
          return
        }

        const containerId = this.#getContainerId(e)
        const pane = this.#panes.get(containerId)

        // The core renders the pane again whenever its props change, for
        // example the theme: update the existing component instead of creating
        // another.
        if (pane?.element === e) {
          pane.props.set(props)
          pane.inputs.set(plugin.inputs)
          return
        }

        // The container was recreated, so replace the previous pane.
        if (pane) this.#destroyComponentsInContainer(pane.element)
        const signalProps =
          signal<TanStackDevtoolsAngularPluginInputProps>(props)
        const signalPluginInputs = signal(plugin.inputs)
        this.#panes.set(containerId, {
          element: e,
          props: signalProps,
          inputs: signalPluginInputs,
        })
        const signalInputs = mergeInputs(signalProps, signalPluginInputs)

        runInInjectionContext(this.#viewInjector, () => {
          if (isClassConstructor<unknown>(plugin.render)) {
            this.renderComponent(plugin.render, e, signalInputs)
          } else {
            this.#renderComponentFunction(
              plugin.render as Exclude<
                TanStackDevtoolsAngularPluginRender,
                Type<any> | null
              >,
              e,
              containerId,
              signalProps,
              signalInputs,
            )
          }
        })
      },
      destroy: (pluginId) => {
        const containerId = `${PLUGIN_CONTAINER_ID}-${pluginId}`
        const pane = this.#panes.get(containerId)
        if (!pane) return
        this.#panes.delete(containerId)
        this.#destroyComponentsInContainer(pane.element)
      },
    }
  }

  async #renderComponentFunction(
    renderFn: Exclude<TanStackDevtoolsAngularPluginRender, Type<any> | null>,
    container: HTMLElement,
    containerId: string,
    signalProps: Signal<TanStackDevtoolsAngularPluginInputProps>,
    signalInputs: Signal<TanStackDevtoolsAngularPluginInputProps>,
  ) {
    const result = await renderFn()
    if (!result) return

    // While an async render was pending the pane may have been destroyed or
    // rendered into a new container: don't mount into the stale one.
    if (this.#panes.get(containerId)?.props !== signalProps) return

    if (isClassConstructor(result) || 'default' in result) {
      const instance = 'default' in result ? result.default : result
      if (!instance) return
      const componentRef = createComponent(instance, {
        environmentInjector: this.#injector,
        hostElement: container,
      })
      this.#attachComponentRef(componentRef, signalInputs)
    } else {
      this.#renderFunctionalComponent(result, container, signalInputs)
    }
  }

  #renderFunctionalComponent(
    fn: TanStackDevtoolsAngularFunctionalComponent,
    container: HTMLElement,
    inputs: () => TanStackDevtoolsAngularPluginInputProps,
  ) {
    const component = createComponent(TanStackPluginView, {
      hostElement: container,
      environmentInjector: this.#injector,
      elementInjector: this.#viewInjector,
    })
    this.#attachComponentRef(component, inputs)
    const unmount = runInInjectionContext(this.#injector, () =>
      fn(inputs, component.location.nativeElement),
    )
    component.onDestroy(() => unmount())
  }

  private renderComponent(
    component: Type<any>,
    container: HTMLElement,
    inputs: Signal<Record<string, unknown>>,
  ) {
    const componentRef = createComponent(component, {
      environmentInjector: this.#injector,
      elementInjector: this.#viewInjector,
      hostElement: container,
    })
    this.#attachComponentRef(componentRef, inputs)
  }

  #attachComponentRef(
    componentRef: ComponentRef<any>,
    inputs: () => Record<string, unknown>,
  ) {
    const mirror = reflectComponentType(componentRef.componentType)
    if (!mirror) {
      throw new Error(
        `[@tanstack-devtools/angular] The provided type is not a component`,
      )
    }

    const setInputs = (latestInputs: Record<string, unknown>) => {
      for (const input of mirror.inputs) {
        if (input.propName in latestInputs) {
          componentRef.setInput(input.propName, latestInputs[input.propName])
        }
      }
    }

    // The effect first runs after `detectChanges` below, so set the inputs now:
    // otherwise `ngOnInit` and the first render would see them as `undefined`.
    setInputs(untracked(inputs))
    effect(() => setInputs(inputs()), { injector: componentRef.injector })

    this.#appRef.attachView(componentRef.hostView)
    componentRef.changeDetectorRef.detectChanges()
    this.#componentRefs.push(componentRef)
  }

  #getContainerId(container: HTMLElement) {
    let containerId = this.#containerIds.get(container)
    if (containerId === undefined) {
      containerId = container.id
      this.#containerIds.set(container, containerId)
    }
    return containerId
  }

  // Every component is created with its container as the host element.
  #destroyComponentsInContainer(container: HTMLElement) {
    this.#componentRefs = this.#componentRefs.filter((ref) => {
      if (ref.location.nativeElement === container) {
        ref.destroy()
        this.#appRef.detachView(ref.hostView)
        return false
      }
      return true
    })
  }

  #destroyAllComponents() {
    for (const ref of this.#componentRefs) {
      this.#appRef.detachView(ref.hostView)
      ref.destroy()
    }
    this.#componentRefs = []
    this.#titles.clear()
    this.#panes.clear()
  }
}

// Merges the user inputs over the core props. `inputs` is a signal, so a new
// plugin passed for the same container updates them, and its value may be a
// function: read it inside `computed`, so signals it reads update the inputs.
function mergeInputs<T extends object>(
  props: Signal<T>,
  inputs: Signal<TanStackDevtoolsAngularPluginInputs | undefined>,
): Signal<T> {
  return computed(() => {
    const userInputs = inputs()
    return {
      ...props(),
      ...(typeof userInputs === 'function' ? userInputs() : userInputs),
    }
  })
}

function isClassConstructor<T>(
  o: unknown,
): o is new (...args: Array<any>) => T {
  return typeof o === 'function' && !!o.prototype && !!o.prototype.constructor
}
