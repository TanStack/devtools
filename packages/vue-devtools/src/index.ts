import Devtools from './vue-devtools.vue'

/**
 * Mounts the devtools and renders the `plugins` into them as part of the Vue tree of the app, so
 * plugins can use what the app provides. The devtools mount in `onMounted`, so the server only
 * renders an empty `<div>`.
 * @example
 * ```vue
 * <script setup lang="ts">
 * import { TanStackDevtools } from '@tanstack/vue-devtools'
 * import YourPluginPanel from './YourPluginPanel.vue'
 *
 * const plugins = [{ name: 'Your Plugin', component: YourPluginPanel }]
 * </script>
 *
 * <template>
 *   <TanStackDevtools :plugins="plugins" />
 * </template>
 * ```
 */
export const TanStackDevtools = Devtools

export type {
  TanStackDevtoolsVuePlugin,
  TanStackDevtoolsVueInit,
} from './types'
