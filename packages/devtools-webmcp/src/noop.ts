import type { RegisterDevtoolsToolsOptions } from './types'

/**
 * Does not register tools. This is the root export of the package outside development, so the real
 * helper can be removed from the bundle.
 * @param _options - Unused.
 * @returns A cleanup function that does nothing.
 * @example
 * ```ts
 * const stop = registerDevtoolsTools({
 *   pluginId: 'tanstack.query',
 *   tools: [],
 * })
 *
 * stop()
 * ```
 */
export function registerDevtoolsTools(_options: RegisterDevtoolsToolsOptions) {
  return () => {}
}
