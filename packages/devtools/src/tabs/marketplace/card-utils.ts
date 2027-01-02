import type { PluginCard } from './types'

/**
 * Returns the label for the button of a card. The progress of an action comes before the action
 * itself.
 * @param card - The card the button belongs to.
 * @returns The label, which names the missing package if one is required.
 */
export const getButtonText = (card: PluginCard): string => {
  if (card.status === 'installing') return 'Installing...'
  if (card.status === 'success') return 'Installed!'
  if (card.status === 'error') return 'Error'

  switch (card.actionType) {
    case 'install':
      return 'Install'
    case 'install-devtools':
      return 'Install Devtools'
    case 'add-to-devtools':
      return 'Add to Devtools'
    case 'add-manually':
      return 'Add Manually'
    case 'requires-package':
      return `Requires ${card.requiredPackageName}`
    case 'wrong-framework':
      return 'Different Framework'
    case 'already-installed':
      return 'Already Installed'
    case 'bump-version':
      return 'Bump Version'
    case 'version-mismatch':
      return 'Version Mismatch'
    default:
      return 'Install'
  }
}

/**
 * Returns the button style that fits the action of a card.
 * @param card - The card the button belongs to.
 * @returns `danger` if the plugin cannot be used, `warning` if a version bump is needed,
 * `secondary` if it is already active or has to be added by hand, or `primary` otherwise.
 */
export const getButtonVariant = (
  card: PluginCard,
): 'primary' | 'secondary' | 'danger' | 'warning' => {
  if (
    card.actionType === 'requires-package' ||
    card.actionType === 'wrong-framework' ||
    card.actionType === 'version-mismatch'
  )
    return 'danger'
  if (card.actionType === 'bump-version') return 'warning'
  if (
    card.actionType === 'already-installed' ||
    card.actionType === 'add-manually'
  )
    return 'secondary'
  return 'primary'
}

/**
 * Returns the classes that color the badge in the corner of a card.
 * @param card - The card the badge belongs to.
 * @param styles - The accessor returned by `createStyles`.
 * @returns The base class, followed by the one for the action of the card.
 */
export const getBadgeClass = (card: PluginCard, styles: any): string => {
  const s = styles()
  const base = s.pluginMarketplaceCardBadge
  switch (card.actionType) {
    case 'install':
    case 'install-devtools':
      return `${base} ${s.pluginMarketplaceCardBadgeInstall}`
    case 'add-to-devtools':
    case 'add-manually':
      return `${base} ${s.pluginMarketplaceCardBadgeAdd}`
    // Active matches the green rule down the card's leading edge, so the two
    // signals for "this one is running" agree instead of using two colors.
    case 'already-installed':
      return `${base} ${s.pluginMarketplaceCardBadgeActive}`
    case 'bump-version':
    case 'version-mismatch':
      return `${base} ${s.pluginMarketplaceCardBadgeBlocked}`
    case 'requires-package':
    case 'wrong-framework':
      return `${base} ${s.pluginMarketplaceCardBadgeRequires}`
    default:
      return base
  }
}

/**
 * Returns the availability of a plugin as shown in the badge of its card.
 * @param card - The card the badge belongs to.
 * @returns The text, or an empty string if the required package needs a version bump.
 */
export const getBadgeText = (card: PluginCard): string => {
  switch (card.actionType) {
    case 'install':
    case 'install-devtools':
      return 'Available'
    case 'add-to-devtools':
    case 'add-manually':
      return 'Installed'
    case 'already-installed':
      return 'Active'
    case 'version-mismatch':
      return 'Incompatible'
    case 'requires-package':
      return 'Unavailable'
    case 'wrong-framework':
      return 'Other Framework'
    default:
      return ''
  }
}
