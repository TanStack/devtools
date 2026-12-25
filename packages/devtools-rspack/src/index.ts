import { TanStackDevtoolsRspackPlugin } from './plugin'
import type { TanStackDevtoolsConfig } from '@tanstack/devtools-bundler-core'

export type { ConsoleLevel } from '@tanstack/devtools-bundler-core'
/**
 * Options for {@link devtools}.
 */
export type TanStackDevtoolsRspackConfig = TanStackDevtoolsConfig

/**
 * Returns the config unchanged. Use it to get type checking for options that are defined separately
 * from the plugin.
 * @param config - The options to pass to {@link devtools}.
 * @returns The same object.
 * @example
 * ```ts
 * import { defineDevtoolsConfig, devtools } from '@tanstack/devtools-rspack'
 *
 * const config = defineDevtoolsConfig({
 *   consolePiping: { levels: ['error', 'warn'] },
 * })
 *
 * export default {
 *   plugins: [devtools(config)],
 * }
 * ```
 */
export const defineDevtoolsConfig = (config: TanStackDevtoolsRspackConfig) =>
  config

/**
 * Creates the Rspack plugin for TanStack Devtools. In development it starts the event bus with the
 * dev server, injects source locations, enhances console logs and pipes them between the browser
 * and the terminal. In production builds it removes the devtools.
 * @param args - The options. Every feature is enabled if they are left out.
 * @returns The plugin, to be added to `plugins`.
 * @example
 * ```ts
 * import { devtools } from '@tanstack/devtools-rspack'
 *
 * export default {
 *   plugins: [devtools()],
 * }
 * ```
 */
export const devtools = (args?: TanStackDevtoolsRspackConfig) =>
  new TanStackDevtoolsRspackPlugin(args)
