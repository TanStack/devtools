import type { PluginMetadata } from '../plugin-registry'

type InstallStatus = 'idle' | 'installing' | 'success' | 'error'

/**
 * What the user can do with a plugin in the marketplace, or why nothing can be done. It decides the
 * badge and the button of the card.
 */
export type ActionType =
  | 'install'
  | 'install-devtools'
  | 'add-to-devtools'
  | 'add-manually'
  | 'requires-package'
  | 'wrong-framework'
  | 'already-installed'
  | 'version-mismatch'
  | 'bump-version'

/**
 * A plugin in the marketplace, combined with the state of the current project.
 */
export interface PluginCard {
  /**
   * The package the plugin depends on, or an empty string if it needs none.
   */
  requiredPackageName: string
  /**
   * The npm package of the plugin. Install results are matched to cards by this name.
   */
  devtoolsPackage: string
  /**
   * The framework the plugin supports, or `other` if it fits any project.
   */
  framework: string
  /**
   * Whether the project depends on the required package. Always `false` if there is none.
   */
  hasPackage: boolean
  /**
   * Whether the package of the plugin is in the dependencies of the project.
   */
  hasDevtools: boolean
  /**
   * Whether a plugin registered in the devtools looks like this one, judging by its ID.
   */
  isRegistered: boolean
  /**
   * What clicking the button does, or why it is disabled.
   */
  actionType: ActionType
  /**
   * The progress of the last action. The button is shown only while it is `idle`.
   */
  status: InstallStatus
  /**
   * Why the last action failed, shown on the card when `status` is `error`.
   */
  error?: string
  /**
   * Whether the plugin fits the framework of the project. Plugins for `other` always do.
   */
  isCurrentFramework: boolean
  /**
   * The registry entry of the plugin, with its title, description, tags and links.
   */
  metadata?: PluginMetadata
  /**
   * The version check of the required package. Missing if the project does not depend on it.
   */
  versionInfo?: {
    /**
     * The version as written in `package.json`, including a prefix such as `^`.
     */
    current: string
    /**
     * The lowest supported version. The highest one is only mentioned in `reason`.
     */
    required?: string
    /**
     * Whether the version is supported. Also `true` if it cannot be parsed.
     */
    satisfied: boolean
    /**
     * Which version is needed instead, set only if the current one is not supported.
     */
    reason?: string
  }
}

/**
 * A collapsible group of cards in the marketplace.
 */
export interface PluginSection {
  /**
   * The kind of section: `featured`, `active` or `available`.
   */
  id: string
  /**
   * The heading shown above the cards.
   */
  displayName: string
  /**
   * The plugins of the section. Can be empty in the `featured` section, which is always present.
   */
  cards: Array<PluginCard>
}

export const FRAMEWORKS = [
  'react',
  'solid',
  'vue',
  'svelte',
  'angular',
] as const
