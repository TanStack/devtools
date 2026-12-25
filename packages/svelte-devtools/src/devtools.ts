import { TanStackDevtoolsCore } from '@tanstack/devtools'
import { flushSync, mount, unmount } from 'svelte'
import ComponentHost from './ComponentHost.svelte'
import type { TanStackDevtoolsPlugin } from '@tanstack/devtools'
import type { Component } from 'svelte'
import type {
  TanStackDevtoolsSvelteInit,
  TanStackDevtoolsSveltePlugin,
} from './types.js'

type MountedComponent = ReturnType<typeof ComponentHost>

/**
 * The `TanStackDevtoolsSvelteAdapter` connects the `TanStackDevtools` component to the devtools
 * core. It mounts the components of the plugins into the elements the core gives it.
 */
export class TanStackDevtoolsSvelteAdapter {
  private devtools: TanStackDevtoolsCore | null = null
  private mountedComponents = new Map<HTMLElement, MountedComponent>()

  /**
   * Creates the devtools and mounts them into `target`. They load asynchronously, so `target` is
   * still empty when this returns.
   * @param target - The element that hosts the devtools.
   * @param init - The current props of the `TanStackDevtools` component.
   */
  mount(target: HTMLElement, init: TanStackDevtoolsSvelteInit) {
    const pluginsMap = this.getPluginsMap(init.plugins)

    this.devtools = new TanStackDevtoolsCore({
      config: init.config,
      eventBusConfig: init.eventBusConfig,
      plugins: pluginsMap,
    })

    this.devtools.mount(target)
  }

  /**
   * Passes changed props to the devtools. Does nothing when they are not mounted. `eventBusConfig`
   * and the persisted settings in `config` do not change after mount.
   * @param init - The current props of the `TanStackDevtools` component.
   */
  update(init: TanStackDevtoolsSvelteInit) {
    if (this.devtools) {
      this.devtools.setConfig({
        // Always pass the function-valued keys, so removing one from `config`
        // clears it in the core instead of keeping the previous value.
        config: {
          ...init.config,
          customTrigger: init.config?.customTrigger,
          openSourceUrl: init.config?.openSourceUrl,
        },
        eventBusConfig: init.eventBusConfig,
        plugins: this.getPluginsMap(init.plugins),
      })
    }
  }

  /**
   * Unmounts the components of all plugins, then the devtools.
   */
  destroy() {
    this.destroyAllComponents()
    if (this.devtools) {
      this.devtools.unmount()
      this.devtools = null
    }
  }

  private getPluginsMap(
    plugins?: Array<TanStackDevtoolsSveltePlugin>,
  ): Array<TanStackDevtoolsPlugin> {
    if (!plugins) return []
    return plugins.map((plugin) => this.convertPlugin(plugin))
  }

  private convertPlugin(
    plugin: TanStackDevtoolsSveltePlugin,
  ): TanStackDevtoolsPlugin {
    let panelContainer: HTMLElement | undefined

    return {
      id: plugin.id,
      defaultOpen: plugin.defaultOpen,
      name:
        typeof plugin.name === 'string'
          ? plugin.name
          : (el, props) => {
              this.renderComponent(plugin.name as Component<any>, el, {
                ...props,
                ...(plugin.props ?? {}),
              })
            },
      destroyTitle: (heading) => {
        this.destroyComponentInContainer(heading)
      },
      render: (el, props) => {
        if (panelContainer && panelContainer !== el) {
          this.destroyComponentInContainer(panelContainer)
        }
        panelContainer = el
        this.renderComponent(plugin.component, el, {
          ...props,
          ...(plugin.props ?? {}),
        })
      },
      destroy: () => {
        if (panelContainer) {
          this.destroyComponentInContainer(panelContainer)
          panelContainer = undefined
        }
      },
    }
  }

  private renderComponent(
    component: Component<any>,
    container: HTMLElement,
    props: Record<string, unknown>,
  ) {
    const mounted = this.mountedComponents.get(container)
    if (mounted) {
      flushSync(() => mounted.update(component, props))
      return
    }

    const instance = mount(ComponentHost, {
      target: container,
      props: { component, componentProps: props },
    })
    this.mountedComponents.set(container, instance)
    flushSync()
  }

  private destroyComponentInContainer(container: HTMLElement) {
    const instance = this.mountedComponents.get(container)
    if (!instance) return

    this.mountedComponents.delete(container)
    unmount(instance)
  }

  private destroyAllComponents() {
    const instances = [...this.mountedComponents.values()]
    this.mountedComponents.clear()
    for (const instance of instances) {
      unmount(instance)
    }
  }
}
