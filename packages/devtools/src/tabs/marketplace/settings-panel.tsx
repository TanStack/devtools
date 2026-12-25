import { Checkbox, CloseIcon } from '@tanstack/devtools-ui'
import { Show } from 'solid-js'
import { createStyles } from '../../styles/use-styles'
import type { Accessor, Setter } from 'solid-js'

interface SettingsPanelProps {
  isOpen: Accessor<boolean>
  onClose: () => void
  showActivePlugins: Accessor<boolean>
  setShowActivePlugins: Setter<boolean>
}

/**
 * Renders the drawer with the marketplace settings, currently only whether active plugins are
 * listed.
 * @param props - The open state, the setting, and the callbacks that change them.
 * @returns The drawer, or nothing while it is closed.
 */
export const SettingsPanel = (props: SettingsPanelProps) => {
  const styles = createStyles()

  return (
    <Show when={props.isOpen()}>
      <div
        class={styles().pluginMarketplaceSettingsPanel}
        data-tsd-surface
        role="dialog"
        aria-label="Marketplace settings"
      >
        <div class={styles().pluginMarketplaceSettingsPanelHeader}>
          <h3 class={styles().pluginMarketplaceSettingsPanelTitle}>
            Marketplace Settings
          </h3>
          <button
            type="button"
            aria-label="Close marketplace settings"
            data-tsd-control
            class={styles().pluginMarketplaceSettingsPanelClose}
            onClick={() => props.onClose()}
          >
            <CloseIcon />
          </button>
        </div>
        <div class={styles().pluginMarketplaceSettingsPanelContent}>
          <Checkbox
            label="Show active plugins"
            description="Display installed plugins in a separate section"
            checked={props.showActivePlugins()}
            onChange={(checked) => props.setShowActivePlugins(checked)}
          />
        </div>
      </div>
    </Show>
  )
}
