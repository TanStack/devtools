import type {
  ClientEventBusConfig,
  TanStackDevtoolsConfig,
} from '@tanstack/devtools'
import type { Component } from 'svelte'

/**
 * A plugin for `TanStackDevtools`, with its pane and title rendered by Svelte.
 */
export type TanStackDevtoolsSveltePlugin = {
  /**
   * The unique ID of the plugin. If omitted, one is made from the position of the plugin in the
   * list, and from `name` if it is a string.
   */
  id?: string
  /**
   * The component rendered in the pane. It receives the plugin props (`theme`, `devtoolsOpen` and
   * `visible`) merged with `props`.
   */
  component: Component<any>
  /**
   * The title of the plugin: a string, or a component that receives `theme` and `devtoolsOpen`
   * merged with `props`.
   */
  name: string | Component<any>
  /**
   * Extra props for the components. They override the plugin props of the same name.
   */
  props?: Record<string, any>
  /**
   * Set this to `true` to open the plugin when the devtools load with no plugin open. A plugin that
   * is the only one opens either way.
   * @defaultValue false
   */
  defaultOpen?: boolean
}

/**
 * The props accepted by `TanStackDevtools`.
 */
export interface TanStackDevtoolsSvelteInit {
  /**
   * Array of plugins to be used in the devtools. Each plugin should have a `component` that is a
   * Svelte component.
   * @example
   * ```svelte
   * <script lang="ts">
   *   import { TanStackDevtools } from '@tanstack/svelte-devtools'
   *   import YourPluginPanel from './YourPluginPanel.svelte'
   *
   *   const plugins = [{ name: 'Your Plugin', component: YourPluginPanel }]
   * </script>
   *
   * <TanStackDevtools {plugins} />
   * ```
   */
  plugins?: Array<TanStackDevtoolsSveltePlugin>
  /**
   * Configuration for the devtools shell. These configuration options are used to set the initial
   * state of the devtools when it is started for the first time. Afterwards, the settings are
   * persisted in local storage and changed through the settings panel.
   *
   * The function-valued options, `customTrigger` and `openSourceUrl`, are never persisted, so they
   * keep following the config after mount.
   * `hideInAutomation` is always read from this config, even if there are saved settings.
   */
  config?: Partial<TanStackDevtoolsConfig>
  /**
   * Configuration for the TanStack Devtools client event bus. It is read once, when the devtools
   * are created, so later changes have no effect.
   */
  eventBusConfig?: ClientEventBusConfig
}
