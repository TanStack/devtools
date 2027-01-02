import type {
  ClientEventBusConfig,
  TanStackDevtoolsConfig,
} from '@tanstack/devtools'
import type { Component } from 'vue'

/**
 * A plugin for `TanStackDevtools`, with its pane and title rendered by Vue.
 */
export type TanStackDevtoolsVuePlugin = {
  /**
   * The unique ID of the plugin. If omitted, one is made from the position of the plugin in the
   * list, and from `name` if it is a string.
   */
  id?: string
  /**
   * The component rendered in the pane. It receives the plugin props (`theme`, `devtoolsOpen` and
   * `visible`) merged with `props`, both as separate props and as one `devtoolsProps` object.
   */
  component: Component
  /**
   * The title of the plugin: a string, or a component that receives `theme` and `devtoolsOpen`, but
   * not `props`.
   */
  name: string | Component
  /**
   * Extra props for `component`. They override the plugin props of the same name.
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
export interface TanStackDevtoolsVueInit {
  /**
   * Array of plugins to be used in the devtools.
   * Each plugin should have a `component` that is a Vue component.
   * @example
   * ```vue
   * <script setup lang="ts">
   * import { TanStackDevtools } from '@tanstack/vue-devtools'
   * import { VueQueryDevtoolsPanel } from '@tanstack/vue-query-devtools'
   *
   * const plugins = [{ name: 'Vue Query', component: VueQueryDevtoolsPanel }]
   * </script>
   *
   * <template>
   *   <TanStackDevtools
   *     :eventBusConfig="{ connectToServerBus: true }"
   *     :plugins="plugins"
   *   />
   * </template>
   * ```
   */
  plugins?: Array<TanStackDevtoolsVuePlugin>
  /**
   * Configuration for the devtools shell. These configuration options are used to set the
   * initial state of the devtools when it is started for the first time. Afterwards,
   * the settings are persisted in local storage and changed through the settings panel.
   *
   * The function-valued options, `customTrigger` and `openSourceUrl`, are never
   * persisted, so they keep following the config after mount.
   * `hideInAutomation` is always read from this config, even if there are saved settings.
   */
  config?: Partial<TanStackDevtoolsConfig>
  /**
   * Configuration for the TanStack Devtools client event bus. It is read once, when the devtools
   * are created, so later changes have no effect.
   */
  eventBusConfig?: ClientEventBusConfig
}
