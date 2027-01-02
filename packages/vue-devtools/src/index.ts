import Devtools from './vue-devtools.vue'
import type {
  AllowedComponentProps,
  ComponentCustomProps,
  ComponentOptionsMixin,
  DefineComponent,
  VNodeProps,
} from 'vue'
import type { TanStackDevtoolsVueInit } from './types'

/**
 * The type of `TanStackDevtools`, with the 12 type arguments that `DefineComponent` has in every
 * supported Vue version. The inferred type also has the ones added in later versions, and with an
 * older one the component would silently become `any`. The defaults are not used, since they accept
 * any member on the instance and add `undefined` to the keys of `$props`.
 */
type TanStackDevtoolsComponent = DefineComponent<
  TanStackDevtoolsVueInit,
  {},
  {},
  {},
  {},
  ComponentOptionsMixin,
  ComponentOptionsMixin,
  {},
  string,
  VNodeProps & AllowedComponentProps & ComponentCustomProps,
  Readonly<TanStackDevtoolsVueInit>,
  {}
>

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
export const TanStackDevtools: TanStackDevtoolsComponent = Devtools

export type {
  TanStackDevtoolsVuePlugin,
  TanStackDevtoolsVueInit,
} from './types'
