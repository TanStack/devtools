import { SearchIcon, SettingsIcon } from '@tanstack/devtools-ui'
import { createStyles } from '../../styles/use-styles'
import { TagFilters } from './tag-filters'
import type { Accessor } from 'solid-js'

interface MarketplaceHeaderProps {
  searchInput: Accessor<string>
  onSearchInput: (value: string) => void
  onSettingsClick: () => void
  tags: Accessor<Array<string>>
  selectedTags: Accessor<Set<string>>
  onToggleTag: (tag: string) => void
}

/**
 * Renders the title of the marketplace with the search field, the settings button and the tag
 * filters.
 * @param props - The state of the search and the tags, and the callbacks that change them.
 * @returns The header element.
 */
export const MarketplaceHeader = (props: MarketplaceHeaderProps) => {
  const styles = createStyles()

  return (
    <div class={styles().pluginMarketplaceHeader}>
      <div class={styles().pluginMarketplaceTitleRow}>
        <div class={styles().pluginMarketplaceTitleBlock}>
          <h2 class={styles().pluginMarketplaceTitle}>Plugin Marketplace</h2>
          <p class={styles().pluginMarketplaceDescription}>
            Discover and install devtools for TanStack Query, Router, Form, and
            Pacer
          </p>
        </div>
        <div
          data-testid="marketplace-controls"
          class={styles().pluginMarketplaceControls}
        >
          <div class={styles().pluginMarketplaceSearchWrapper}>
            <SearchIcon />
            <input
              type="text"
              aria-label="Search plugins"
              data-tsd-control
              class={styles().pluginMarketplaceSearch}
              placeholder="Search plugins..."
              value={props.searchInput()}
              onInput={(e) => props.onSearchInput(e.currentTarget.value)}
            />
          </div>
          <button
            type="button"
            aria-label="Marketplace settings"
            data-tsd-control
            class={styles().pluginMarketplaceSettingsButton}
            onClick={() => props.onSettingsClick()}
          >
            <SettingsIcon />
          </button>
        </div>
      </div>

      <TagFilters
        tags={props.tags}
        selectedTags={props.selectedTags}
        onToggleTag={props.onToggleTag}
      />
    </div>
  )
}
