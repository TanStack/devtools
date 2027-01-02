import * as Devtools from './A11yDevtools'
import * as plugin from './plugin'

/**
 * Renders the accessibility panel on its own, outside the TanStack Devtools. It renders nothing
 * unless `NODE_ENV` is `development`; import it from `@tanstack/devtools-a11y/vue/production` to
 * use it in other environments.
 * @example
 * ```vue
 * <script setup lang="ts">
 * import { A11yDevtoolsPanel } from '@tanstack/devtools-a11y/vue'
 * </script>
 *
 * <template>
 *   <A11yDevtoolsPanel
 *     :devtools-props="{ theme: 'dark', devtoolsOpen: true }"
 *   />
 * </template>
 * ```
 */
export const A11yDevtoolsPanel =
  process.env.NODE_ENV !== 'development'
    ? Devtools.A11yDevtoolsPanelNoOp
    : Devtools.A11yDevtoolsPanel

/**
 * Creates the plugin that adds the accessibility panel to the TanStack Devtools. Its tab stays
 * empty unless `NODE_ENV` is `development`; import it from
 * `@tanstack/devtools-a11y/vue/production` to use it in other environments.
 * @example
 * ```vue
 * <script setup lang="ts">
 * import { TanStackDevtools } from '@tanstack/vue-devtools'
 * import { a11yDevtoolsPlugin } from '@tanstack/devtools-a11y/vue'
 *
 * const plugins = [a11yDevtoolsPlugin()]
 * </script>
 *
 * <template>
 *   <TanStackDevtools :plugins="plugins" />
 * </template>
 * ```
 */
export const a11yDevtoolsPlugin =
  process.env.NODE_ENV !== 'development'
    ? plugin.a11yDevtoolsNoOpPlugin
    : plugin.a11yDevtoolsPlugin

export type { A11yDevtoolsVueInit } from './A11yDevtools'
