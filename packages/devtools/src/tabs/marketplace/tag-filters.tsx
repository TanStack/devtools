import { For, Show } from 'solid-js'
import { createStyles } from '../../styles/use-styles'
import type { Accessor } from 'solid-js'

interface TagFiltersProps {
  tags: Accessor<Array<string>>
  selectedTags: Accessor<Set<string>>
  onToggleTag: (tag: string) => void
}

/**
 * Renders a toggle button for each tag that the marketplace can be filtered by.
 * @param props - The available tags, the selected ones, and the callback for a click on a tag.
 * @returns The row of buttons, or nothing if there are no tags.
 */
export const TagFilters = (props: TagFiltersProps) => {
  const styles = createStyles()

  return (
    <Show when={props.tags().length > 0}>
      <div class={styles().pluginMarketplaceTagsContainer}>
        <For each={props.tags()}>
          {(tag) => (
            <button
              type="button"
              data-tsd-control
              data-tsd-selected={props.selectedTags().has(tag)}
              aria-pressed={props.selectedTags().has(tag) ? 'true' : 'false'}
              class={[
                styles().pluginMarketplaceTagButton,
                {
                  [styles().pluginMarketplaceTagButtonActive]: props
                    .selectedTags()
                    .has(tag),
                },
              ]}
              onClick={() => props.onToggleTag(tag)}
            >
              {tag}
            </button>
          )}
        </For>
      </div>
    </Show>
  )
}
