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
  #componentRefs = signal<Array<ComponentRef<any>>>([])
  // Title components by container id, so a re-render updates them in place.
  #titles = new Map<
    string,
    {
      element: HTMLElement
      props: WritableSignal<TanStackDevtoolsAngularPluginInputProps>
    }
  >()
  // Pane components by container id, so a re-render updates them in place.
  #panes = new Map<
    string,
    {
      element: HTMLElement
      props: WritableSignal<TanStackDevtoolsAngularPluginInputProps>
    }
  >()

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

      this.#destroyAllComponents()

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
              const title = this.#titles.get(e.id)

              // The core renders the title again whenever its props change:
              // update the existing component instead of creating another.
              if (title?.element === e) {
                title.props.set(props)
                return
              }

              // The container was recreated, so replace the previous title.
              this.#destroyComponentsInContainer(e.id)
              const signalProps =
                signal<TanStackDevtoolsAngularPluginInputProps>(props)
              this.#titles.set(e.id, { element: e, props: signalProps })
              this.renderComponent(
                plugin.name as Type<any>,
                e,
                mergeInputs(signalProps, plugin.inputs),
              )
            },
      destroyTitle: (heading) => {
        // A replacement heading with the same id can already own the entry.
        if (this.#titles.get(heading.id)?.element !== heading) return
        this.#titles.delete(heading.id)
        this.#destroyComponentsInContainer(heading.id)
      },
      render: (e, props) => {
        if (!plugin.render) {
          return
        }

        const pane = this.#panes.get(e.id)

        // The core renders the pane again whenever its props change, for
        // example the theme: update the existing component instead of creating
        // another.
        if (pane?.element === e) {
          pane.props.set(props)
          return
        }

        // The container was recreated, so replace the previous pane.
        this.#destroyComponentsInContainer(e.id)
        const signalProps =
          signal<TanStackDevtoolsAngularPluginInputProps>(props)
        this.#panes.set(e.id, { element: e, props: signalProps })
        const signalInputs = mergeInputs(signalProps, plugin.inputs)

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
              signalProps,
              signalInputs,
            )
          }
        })
      },
      destroy: (pluginId) => {
        const containerId = `${PLUGIN_CONTAINER_ID}-${pluginId}`
        this.#panes.delete(containerId)
        this.#destroyComponentsInContainer(containerId)
      },
    }
  }

  async #renderComponentFunction(
    renderFn: Exclude<TanStackDevtoolsAngularPluginRender, Type<any> | null>,
    container: HTMLElement,
    signalProps: Signal<TanStackDevtoolsAngularPluginInputProps>,
    signalInputs: Signal<TanStackDevtoolsAngularPluginInputProps>,
  ) {
    const result = await renderFn()
    if (!result) return

    // While an async render was pending the pane may have been destroyed or
    // rendered into a new container: don't mount into the stale one.
    if (this.#panes.get(container.id)?.props !== signalProps) return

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

    effect(
      () => {
        const latestInputs = inputs()
        for (const input of mirror.inputs) {
          if (input.propName in latestInputs) {
            componentRef.setInput(input.propName, latestInputs[input.propName])
          }
        }
      },
      { injector: componentRef.injector },
    )

    this.#appRef.attachView(componentRef.hostView)
    componentRef.changeDetectorRef.detectChanges()
    this.#componentRefs.update((refs) => [...refs, componentRef])
  }

  #destroyComponentsInContainer(containerId: string) {
    this.#componentRefs.update((refs) =>
      refs.filter((ref) => {
        const el = ref.location.nativeElement as HTMLElement
        if (el.id === containerId) {
          ref.destroy()
          this.#appRef.detachView(ref.hostView)
          return false
        }
        return true
      }),
    )
  }

  #destroyAllComponents() {
    const refs = untracked(this.#componentRefs)
    for (const ref of refs) {
      this.#appRef.detachView(ref.hostView)
      ref.destroy()
    }
    this.#componentRefs.set([])
    this.#titles.clear()
    this.#panes.clear()
  }
}

// Merges the user inputs over the core props. `inputs` may be a function, so
// read it inside `computed`: signals it reads update the component's inputs.
function mergeInputs<T extends object>(
  props: Signal<T>,
  inputs: TanStackDevtoolsAngularPluginInputs | undefined,
): Signal<T> {
  return computed(() => ({
    ...props(),
    ...(typeof inputs === 'function' ? inputs() : inputs),
  }))
}

function isClassConstructor<T>(
  o: unknown,
): o is new (...args: Array<any>) => T {
  return typeof o === 'function' && !!o.prototype && !!o.prototype.constructor
}
