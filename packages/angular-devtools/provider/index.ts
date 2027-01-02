export {
  PLUGIN_CONTAINER_ID,
  PLUGIN_TITLE_CONTAINER_ID,
  TanStackDevtoolsCore,
} from '@tanstack/devtools'
export type {
  ClientEventBusConfig,
  TanStackDevtoolsConfig,
  TanStackDevtoolsInit,
  TanStackDevtoolsPlugin,
  TanStackDevtoolsPluginProps,
  TanStackDevtoolsTheme,
} from '@tanstack/devtools'

export { injectDevtoolsPlugins, provideTanStackDevtools } from './with-devtools'
export type {
  WithDevtoolsOptions,
  WithDevtoolsOptionsFn,
} from './with-devtools'
