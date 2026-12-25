import { ChevronDownIcon } from '@tanstack/devtools-ui'
import { createCollapsed } from '../context/use-devtools-context'
import { createStyles } from '../styles/use-styles'
import type { JSX } from '@solidjs/web'

/**
 * Renders the strip below the header that holds the tabs of the active destination. While folded
 * away it stays mounted, but is inert and hidden from screen readers.
 * @param props - The tabs, the accessible name of the strip, and an optional test ID.
 * @returns The `<nav>` element.
 */
export const WorkbenchSecondaryTabs = (props: {
  ariaLabel: string
  dataTestId?: string
  children: JSX.Element
}) => {
  const styles = createStyles()
  const { isCollapsed } = createCollapsed()

  return (
    <nav
      aria-label={props.ariaLabel}
      data-testid={props.dataTestId}
      data-workbench-secondary-tabs
      data-collapsed={isCollapsed() ? 'true' : undefined}
      data-tsd-surface
      // Stays mounted so it can slide; inert keeps its tabs out of the tab order
      // and out of the accessibility tree while it is folded shut.
      inert={isCollapsed() || undefined}
      aria-hidden={isCollapsed() ? 'true' : undefined}
      class={[
        styles().workbenchSecondaryTabs(isCollapsed()),
        'tsd-workbench-secondary-tabs',
      ]}
    >
      {props.children}
    </nav>
  )
}

/**
 * Renders a pull tab hanging off the bottom edge of the subheader, or off the header once the
 * subheader is folded away. It folds ONLY the subheader — the header, the panel height and the
 * destination content are untouched — and the caller renders it only where a subheader exists.
 *
 * It is positioned against the panel rather than nested inside the strip: the strip scrolls
 * horizontally, so an overflowing child of it would be clipped.
 * @returns The toggle button.
 */
export const CollapseToggle = () => {
  const styles = createStyles()
  const { isCollapsed, toggleCollapsed } = createCollapsed()
  const label = () =>
    `${isCollapsed() ? 'Show' : 'Hide'} the plugin and section tabs`

  return (
    <button
      type="button"
      aria-label={label()}
      title={label()}
      aria-expanded={isCollapsed() ? 'false' : 'true'}
      data-testid="workbench-collapse-toggle"
      data-tsd-control
      class={styles().workbenchCollapseToggle(isCollapsed())}
      onClick={toggleCollapsed}
    >
      <span
        aria-hidden="true"
        class={styles().workbenchCollapseIcon}
        style={{
          // Up rolls the subheader away, down brings it back.
          transform: isCollapsed() ? 'rotate(0deg)' : 'rotate(180deg)',
        }}
      >
        <ChevronDownIcon />
      </span>
    </button>
  )
}

/**
 * Renders one tab in {@link WorkbenchSecondaryTabs}. It scrolls into view when it receives focus.
 * @param props - The content, the selected state, the ARIA attributes and the pointer handlers.
 * @returns The tab as a `<button>` element.
 */
export const WorkbenchSecondaryTab = (props: {
  selected: boolean
  children: JSX.Element
  ariaCurrent?: 'page'
  ariaPressed?: boolean
  ariaLabelledBy?: string
  pluginTitleControl?: boolean
  onClick: () => void
  onPointerDown?: (event: PointerEvent) => void
}) => {
  const styles = createStyles()

  return (
    <button
      type="button"
      aria-current={props.ariaCurrent}
      aria-pressed={
        props.ariaPressed === undefined
          ? undefined
          : props.ariaPressed
            ? 'true'
            : 'false'
      }
      aria-labelledby={props.ariaLabelledBy}
      data-plugin-title-control={props.pluginTitleControl ? '' : undefined}
      data-workbench-secondary-tab
      data-tsd-control
      data-tsd-selected={props.selected ? 'true' : undefined}
      class={styles().workbenchSecondaryTab}
      onFocus={(event) =>
        event.currentTarget.scrollIntoView({
          block: 'nearest',
          inline: 'nearest',
        })
      }
      onPointerDown={(event) => props.onPointerDown?.(event)}
      onClick={() => props.onClick()}
    >
      {props.children}
    </button>
  )
}
