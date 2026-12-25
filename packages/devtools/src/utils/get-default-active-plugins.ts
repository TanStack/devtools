import { MAX_ACTIVE_PLUGINS } from './constants'

/**
 * The part of a plugin that decides whether it is opened by default.
 */
export interface PluginWithId {
  /**
   * The ID of the plugin, already filled in if the user left it out.
   */
  id: string
  /**
   * Whether to open the plugin when no plugin is open.
   */
  defaultOpen?: boolean
}

/**
 * Determines which plugins should be opened when none is open.
 *
 * 1. If there is only one plugin, it is opened regardless of `defaultOpen`.
 * 2. If there are several, those with `defaultOpen: true` are opened, up to `MAX_ACTIVE_PLUGINS`.
 * 3. If none of them has `defaultOpen: true`, nothing is opened.
 * @param plugins - The plugins to choose from, in the order they were given.
 * @returns The IDs of the plugins to open.
 */
export function getDefaultActivePlugins(
  plugins: Array<PluginWithId>,
): Array<string> {
  if (plugins.length === 0) {
    return []
  }

  // If there's only 1 plugin, activate it automatically
  if (plugins.length === 1) {
    return [plugins[0]!.id]
  }

  // Otherwise, activate plugins with defaultOpen: true (up to the limit)
  return plugins
    .filter((plugin) => plugin.defaultOpen === true)
    .slice(0, MAX_ACTIVE_PLUGINS)
    .map((plugin) => plugin.id)
}
