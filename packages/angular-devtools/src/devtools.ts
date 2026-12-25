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

// A title or pane rendered into a container. `ref` is set once its component
// is created, which an async pane does only after its render resolves.
interface RenderedEntry {
  element: HTMLElement
  props: WritableSignal<TanStackDevtoolsAngularPluginInputProps>
  inputs: WritableSignal<TanStackDevtoolsAngularPluginInputs | undefined>
  // The plugin's `name` or `render` the entry was created from.
  source: unknown
  ref?: ComponentRef<any>
  // Whether a lazy render failed, while loading or mounting its component, or
  // resolved to no component, so the next render of the pane calls it again.
  empty?: boolean
}

// The host element a functional component mounts into. It fills the pane, so
// the UI mounted into it can size itself against it. The style is inline, not
// in `styles`: the detached devtools render into a popup document, which only
// has the stylesheets that existed when it opened.
@Component({
  standalone: true,
  template: '<ng-content></ng-content>',
  host: { style: 'display: block; height: 100%' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TanStackPluginView {}

/**
 * The `TanStackDevtools` component mounts the devtools into its host element after the first render
 * in the browser, and renders the `plugins` into them.
 * @example
 * ```ts
 * import { Component } from '@angular/core'
 * import { TanStackDevtools } from '@tanstack/angular-devtools'
 *
 * @Component({
 *   selector: 'app-root',
 *   imports: [TanStackDevtools],
 *   template: `<tanstack-devtools [plugins]="plugins" />`,
 * })
 * export class App {
 *   plugins = [{ name: 'Your Plugin', render: YourPluginPanel }]
 * }
 * ```
 */
@Component({
  selector: 'tanstack-devtools',
  standalone: true,
  template: '<ng-content/>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TanStackDevtools {
  readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef)

  /**
   * The plugins to render inside the devtools, none by default. Changes are applied to the running
   * devtools.
   */
  readonly plugins = input<TanStackDevtoolsAngularInit['plugins']>([])
  /**
   * Configuration for the devtools shell, used for the initial state of the devtools. Afterwards, the
   * settings are persisted in local storage and changed through the settings panel.
   */
  readonly config = input<TanStackDevtoolsAngularInit['config']>()
  /**
   * Configuration for the TanStack Devtools client event bus. It is read once, when the devtools are
   * created, so later changes have no effect.
   */
  readonly eventBusConfig =
    input<TanStackDevtoolsAngularInit['eventBusConfig']>()

  readonly devtools = signal<TanStackDevtoolsCore | null>(null)
  // Title components by container id, so a re-render updates them in place.
  #titles = new Map<string, RenderedEntry>()
  // Pane components by container id, so a re-render updates them in place.
  #panes = new Map<string, RenderedEntry>()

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

      // Don't destroy the plugin components here: the core keeps the
      // containers of plugins that stay and renders into them again, which
      // updates the components in place, and it calls `destroy` and
      // `destroyTitle` for the plugins that are gone.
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
              const containerId = e.id
              const title = this.#titles.get(containerId)

              // The core renders the title again whenever its props change:
              // update the existing component instead of creating another.
              if (
                title?.element === e &&
                !isOtherComponent(title.source, plugin.name)
              ) {
                title.props.set(props)
                title.inputs.set(plugin.inputs)
                return
              }

              // The container was recreated, or the plugin now renders another
              // component, so replace the previous title.
              if (title) this.#destroyEntry(title)
              const entry: RenderedEntry = {
                element: e,
                props: signal<TanStackDevtoolsAngularPluginInputProps>(props),
                inputs: signal(plugin.inputs),
                source: plugin.name,
              }
              this.#titles.set(containerId, entry)
              entry.ref = this.renderComponent(
                plugin.name as Type<any>,
                e,
                mergeInputs(entry.props, entry.inputs),
              )
            },
      destroyTitle: (heading) => {
        // A replacement heading with the same id can already own the entry.
        const containerId = heading.id
        const title = this.#titles.get(containerId)
        if (title?.element !== heading) return
        this.#titles.delete(containerId)
        this.#destroyEntry(title)
      },
      render: (e, props) => {
        const containerId = e.id
        const pane = this.#panes.get(containerId)

        // The plugin no longer renders a pane: remove the previous one.
        if (!plugin.render) {
          if (pane) {
            this.#panes.delete(containerId)
            this.#destroyEntry(pane)
          }
          return
        }

        // The core renders the pane again whenever its props change, for
        // example the theme: update the existing component instead of creating
        // another. A lazy render that failed or resolved to nothing is tried
        // again.
        if (
          pane?.element === e &&
          !pane.empty &&
          !isOtherComponent(pane.source, plugin.render)
        ) {
          pane.props.set(props)
          pane.inputs.set(plugin.inputs)
          return
        }

        // The container was recreated, or the plugin now renders another
        // component, so replace the previous pane.
        if (pane) this.#destroyEntry(pane)
        const entry: RenderedEntry = {
          element: e,
          props: signal<TanStackDevtoolsAngularPluginInputProps>(props),
          inputs: signal(plugin.inputs),
          source: plugin.render,
        }
        this.#panes.set(containerId, entry)
        const signalInputs = mergeInputs(entry.props, entry.inputs)

        runInInjectionContext(this.#viewInjector, () => {
          if (isClassConstructor<unknown>(plugin.render)) {
            entry.ref = this.renderComponent(plugin.render, e, signalInputs)
          } else {
            this.#renderComponentFunction(
              plugin.render as Exclude<
                TanStackDevtoolsAngularPluginRender,
                Type<any> | null
              >,
              e,
              containerId,
              entry,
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
        this.#destroyEntry(pane)
      },
    }
  }

  async #renderComponentFunction(
    renderFn: Exclude<TanStackDevtoolsAngularPluginRender, Type<any> | null>,
    container: HTMLElement,
    containerId: string,
    entry: RenderedEntry,
    signalInputs: Signal<TanStackDevtoolsAngularPluginInputProps>,
  ) {
    try {
      const result = await renderFn()
      if (!result) {
        entry.empty = true
        return
      }

      // While an async render was pending the pane may have been destroyed or
      // rendered into a new container: don't mount into the stale one.
      if (this.#panes.get(containerId) !== entry) return

      if (isClassConstructor(result) || 'default' in result) {
        const instance = 'default' in result ? result.default : result
        if (!instance) {
          entry.empty = true
          return
        }
        const componentRef = createComponent(instance, {
          environmentInjector: this.#injector,
        })
        this.#attachComponentRef(componentRef, container, signalInputs)
        entry.ref = componentRef
      } else {
        this.#renderFunctionalComponent(result, container, entry, signalInputs)
      }
    } catch (error) {
      entry.empty = true
      console.error(
        `[@tanstack-devtools/angular] Failed to render the pane in "${containerId}"`,
        error,
      )
      // A functional component throws after its host element was mounted.
      this.#destroyEntry(entry)
    }
  }

  #renderFunctionalComponent(
    fn: TanStackDevtoolsAngularFunctionalComponent,
    container: HTMLElement,
    entry: RenderedEntry,
    inputs: () => TanStackDevtoolsAngularPluginInputProps,
  ) {
    const component = createComponent(TanStackPluginView, {
      environmentInjector: this.#injector,
      elementInjector: this.#viewInjector,
    })
    this.#attachComponentRef(component, container, inputs)
    entry.ref = component
    // Its own injector, so the effects `fn` creates are destroyed with it, also
    // when `fn` throws and is called again.
    const unmount = runInInjectionContext(component.injector, () =>
      fn(inputs, component.location.nativeElement),
    )
    component.onDestroy(() => unmount())
  }

  private renderComponent(
    component: Type<any>,
    container: HTMLElement,
    inputs: Signal<Record<string, unknown>>,
  ): ComponentRef<any> {
    const componentRef = createComponent(component, {
      environmentInjector: this.#injector,
      elementInjector: this.#viewInjector,
    })
    this.#attachComponentRef(componentRef, container, inputs)
    return componentRef
  }

  #attachComponentRef(
    componentRef: ComponentRef<any>,
    container: HTMLElement,
    inputs: () => Record<string, unknown>,
  ) {
    const mirror = reflectComponentType(componentRef.componentType)
    if (!mirror) {
      throw new Error(
        `[@tanstack-devtools/angular] The provided type is not a component`,
      )
    }

    // Mount the host element inside the core's container instead of using the
    // container as the host: the container belongs to the core, so the
    // component's host bindings must not change it, and destroying the
    // component removes only its own host element.
    container.appendChild(componentRef.location.nativeElement)

    // The caller stores the component only after this returns, so if setting
    // the inputs or the first change detection throws, destroy it here:
    // otherwise its host element would stay in the container.
    try {
      // Inputs that a new plugin no longer passes are reset to `undefined`
      // instead of keeping the value of the previous one.
      let setKeys = new Set<string>()
      const setInputs = (latestInputs: Record<string, unknown>) => {
        for (const { propName } of mirror.inputs) {
          if (propName in latestInputs) {
            componentRef.setInput(propName, latestInputs[propName])
          } else if (setKeys.has(propName)) {
            componentRef.setInput(propName, undefined)
          }
        }
        setKeys = new Set(Object.keys(latestInputs))
      }

      // The effect first runs after `detectChanges` below, so set the inputs
      // now: otherwise `ngOnInit` and the first render would see them as
      // `undefined`.
      setInputs(untracked(inputs))
      effect(() => setInputs(inputs()), { injector: componentRef.injector })

      this.#appRef.attachView(componentRef.hostView)
      componentRef.changeDetectorRef.detectChanges()
    } catch (error) {
      this.#appRef.detachView(componentRef.hostView)
      componentRef.destroy()
      throw error
    }
  }

  #destroyEntry(entry: RenderedEntry) {
    const { ref } = entry
    if (!ref) return
    // A failed pane keeps its entry, so clear the component to destroy it once.
    entry.ref = undefined
    this.#appRef.detachView(ref.hostView)
    ref.destroy()
  }

  #destroyAllComponents() {
    for (const entry of this.#titles.values()) this.#destroyEntry(entry)
    for (const entry of this.#panes.values()) this.#destroyEntry(entry)
    this.#titles.clear()
    this.#panes.clear()
  }
}

/**
 * Merges the user inputs over the core props. `inputs` is a signal, so a new
 * plugin passed for the same container updates them, and its value may be a
 * function: read it inside `computed`, so signals it reads update the inputs.
 * @param props - The latest props from the core.
 * @param inputs - The latest `inputs` of the plugin.
 * @returns A signal of the merged inputs.
 */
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

/**
 * Checks whether a new `name` or `render` of a plugin renders another component
 * than the entry was created from. A function that loads the component can be a
 * new function each time `plugins` changes, so only a change of component class
 * counts.
 * @param previous - The `name` or `render` the entry was created from.
 * @param next - The current `name` or `render` of the plugin.
 * @returns `true` if the entry has to be replaced, `false` if its inputs can be updated in place.
 */
function isOtherComponent(previous: unknown, next: unknown) {
  return (
    previous !== next &&
    (isClassConstructor(previous) || isClassConstructor(next))
  )
}

/**
 * Checks whether a value is a class, by its `prototype`. Arrow functions and async functions have
 * none, but a plain `function` does, so it counts as a class too.
 * @param o - The value to check.
 * @returns `true` if `o` can be called with `new`.
 */
function isClassConstructor<T>(
  o: unknown,
): o is new (...args: Array<any>) => T {
  return typeof o === 'function' && !!o.prototype && !!o.prototype.constructor
}
