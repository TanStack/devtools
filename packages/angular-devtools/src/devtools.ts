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
  // Whether a lazy render failed or resolved to no component, so the next
  // render of the pane calls it again.
  empty?: boolean
}

@Component({
  standalone: true,
  template: '<ng-content></ng-content>',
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
              if (title) this.#replaceEntry(title, e)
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
        const containerId = this.#getContainerId(heading)
        const title = this.#titles.get(containerId)
        if (title?.element !== heading) return
        this.#titles.delete(containerId)
        this.#destroyEntry(title)
      },
      render: (e, props) => {
        const containerId = this.#getContainerId(e)
        const pane = this.#panes.get(containerId)

        // The plugin no longer renders a pane: remove the previous one.
        if (!plugin.render) {
          if (pane) {
            this.#panes.delete(containerId)
            this.#replaceEntry(pane, e)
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
        if (pane) this.#replaceEntry(pane, e)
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
    let result: Awaited<ReturnType<typeof renderFn>>
    try {
      result = await renderFn()
    } catch (error) {
      entry.empty = true
      console.error(
        `[@tanstack-devtools/angular] Failed to render the pane in "${containerId}"`,
        error,
      )
      return
    }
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
        hostElement: container,
      })
      this.#attachComponentRef(componentRef, signalInputs)
      entry.ref = componentRef
    } else {
      this.#renderFunctionalComponent(result, container, entry, signalInputs)
    }
  }

  #renderFunctionalComponent(
    fn: TanStackDevtoolsAngularFunctionalComponent,
    container: HTMLElement,
    entry: RenderedEntry,
    inputs: () => TanStackDevtoolsAngularPluginInputProps,
  ) {
    const component = createComponent(TanStackPluginView, {
      hostElement: container,
      environmentInjector: this.#injector,
      elementInjector: this.#viewInjector,
    })
    this.#attachComponentRef(component, inputs)
    entry.ref = component
    const unmount = runInInjectionContext(this.#injector, () =>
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
      hostElement: container,
    })
    this.#attachComponentRef(componentRef, inputs)
    return componentRef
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

    // The effect first runs after `detectChanges` below, so set the inputs now:
    // otherwise `ngOnInit` and the first render would see them as `undefined`.
    setInputs(untracked(inputs))
    effect(() => setInputs(inputs()), { injector: componentRef.injector })

    this.#appRef.attachView(componentRef.hostView)
    componentRef.changeDetectorRef.detectChanges()
  }

  #getContainerId(container: HTMLElement) {
    let containerId = this.#containerIds.get(container)
    if (containerId === undefined) {
      containerId = container.id
      this.#containerIds.set(container, containerId)
    }
    return containerId
  }

  #destroyEntry(entry: RenderedEntry) {
    if (!entry.ref) return
    this.#appRef.detachView(entry.ref.hostView)
    entry.ref.destroy()
  }

  // Destroys the component of an entry before another renders into
  // `container`, or none does. Destroying a component removes its host element
  // from the document and leaves its DOM in it: when the host is `container`
  // itself, put it back where it was, empty.
  #replaceEntry(entry: RenderedEntry, container: HTMLElement) {
    const parent = container.parentNode
    const next = container.nextSibling
    this.#destroyEntry(entry)
    if (entry.element !== container) return
    if (parent && container.parentNode !== parent) {
      parent.insertBefore(container, next)
    }
    container.replaceChildren()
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
