import { createMemo } from 'solid-js'
import { createDevtoolsState } from '../context/use-devtools-context'
import { createStyles } from '../styles/use-styles'
import { tabs } from '../tabs'
import { PluginMarketplace } from '../tabs/plugin-marketplace'
import { PluginWorkspace } from './plugin-workspace'
import type { JSX } from '@solidjs/web'

/**
 * Renders the area below the header, which shows the active destination. The plugin workspace stays
 * mounted and is only hidden while another destination is shown.
 * @param props - Whether the panel is open, and whether to show the marketplace in place of the
 * active tab.
 * @returns The content element.
 */
export const TabContent = (props: {
  isOpen: boolean
  showMarketplace: boolean
}) => {
  const { state } = createDevtoolsState()
  const styles = createStyles()
  const component = createMemo<
    ((props: { isOpen: boolean }) => JSX.Element) | null
  >(() => tabs.find((tab) => tab.id === state().activeTab)?.component || null)

  const showsPlugins = () =>
    !props.showMarketplace && state().activeTab === 'plugins'

  return (
    <div
      class={styles().tabContent}
      data-tsd-surface
      style={{ flex: '1 1 0', 'min-height': '0', position: 'relative' }}
    >
      {/* Mounted once and hidden rather than unmounted. Detaching a pane would
          reload an iframe plugin and drop a canvas context, so the workspace has
          to outlive navigation between destinations. */}
      <PluginWorkspace isOpen={props.isOpen} visible={showsPlugins()} />
      {/* No wrapper: the marketplace shell is its own full-height, clipped
          flex column, and a wrapper here duplicated its `plugin-marketplace`
          test id. */}
      {props.showMarketplace ? (
        <PluginMarketplace />
      ) : (
        component()?.({ isOpen: props.isOpen })
      )}
    </div>
  )
}
