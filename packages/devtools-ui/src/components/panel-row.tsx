import { For } from 'solid-js'
import { resolveSemanticTheme } from '../styles/semantic-theme'
import { css } from '../styles/use-styles'
import { Button } from './button'
import { createTheme } from './theme'
import type { JSX } from '@solidjs/web'
import type { StatusRole } from '../styles/semantic-theme'

/**
 * The props accepted by `StatusIndicator`, which `StatusCount` accepts as well.
 */
interface StatusProps {
  /**
   * The text of the badge.
   */
  label: string
  /**
   * The status that sets the colors of the badge.
   * @defaultValue 'neutral'
   */
  tone?: StatusRole
}
/**
 * Renders a text badge in the color of a status.
 * @param props - The props accepted by `StatusIndicator`.
 * @returns The badge.
 * @example
 * ```tsx
 * import { StatusIndicator } from '@tanstack/devtools-ui'
 *
 * <StatusIndicator label="Stale" tone="warning" />
 * ```
 */
export function StatusIndicator(props: StatusProps) {
  const { theme } = createTheme()
  const status = () =>
    resolveSemanticTheme(theme()).color.status[props.tone ?? 'neutral']
  return (
    <span
      class={css`
        background: ${status().subtleFill};
        color: ${status().text};
        padding: 2px 4px;
        border-radius: 4px;
      `}
    >
      {props.label}
    </span>
  )
}

/**
 * Renders a status badge with a count after its label. With `onClick`, the badge becomes a toggle
 * button, for example to filter a list by status.
 * @param props - The props accepted by `StatusCount`.
 * @returns The badge, or the button around it.
 */
export function StatusCount(
  props: StatusProps & {
    /**
     * The number shown after the label.
     */
    count: number
    /**
     * Set this to `true` to show the button as pressed. It has no effect without `onClick`.
     * @defaultValue false
     */
    selected?: boolean
    /**
     * Makes the badge a button and is called when it is clicked.
     */
    onClick?: () => void
  },
) {
  const content = () => (
    <StatusIndicator
      label={`${props.label} ${props.count}`}
      tone={props.tone}
    />
  )
  return (
    <>
      {props.onClick ? (
        <Button
          compact
          type="button"
          variant="secondary"
          outline={!props.selected}
          aria-pressed={props.selected ? 'true' : 'false'}
          data-tsd-selected={props.selected ? 'true' : undefined}
          onClick={() => props.onClick?.()}
        >
          {content()}
        </Button>
      ) : (
        content()
      )}
    </>
  )
}

/**
 * The props accepted by `PanelRow`.
 */
interface RowProps<T> {
  /**
   * The value that is passed to `onSelect` and `onToggle` to tell which row was used.
   */
  id: T
  /**
   * The main text of the row. The expand button is named after it.
   */
  label: string
  /**
   * Set this to `true` to highlight the row.
   * @defaultValue false
   */
  selected?: boolean
  /**
   * Makes the label a button and is called with the ID of the row when it is clicked.
   */
  onSelect?: (id: NoInfer<T>) => void
  /**
   * The nesting level, which indents the row by 1em each. Negative values count as 0.
   * @defaultValue 0
   */
  depth?: number
  /**
   * Set this to `true` to show the children.
   * @defaultValue false
   */
  expanded?: boolean
  /**
   * Adds an expand button and is called with the ID of the row and the new state when it is
   * clicked. The row does not expand by itself, so update `expanded` here.
   */
  onToggle?: (id: NoInfer<T>, next: boolean) => void
  /**
   * The content in front of the label, such as an icon.
   */
  leading?: JSX.Element
  /**
   * The content right after the label, usually a `StatusIndicator`.
   */
  status?: JSX.Element
  /**
   * The content after the status.
   */
  badges?: JSX.Element
  /**
   * The content after the badges.
   */
  metadata?: JSX.Element
  /**
   * The content after the metadata, usually a `PanelTiming`.
   */
  timing?: JSX.Element
  /**
   * The controls at the end of the row.
   */
  actions?: JSX.Element
  /**
   * The content below the row while it is expanded. It is not indented, so give nested rows a
   * `depth`.
   */
  children?: JSX.Element
}

/**
 * Renders a row of a list or tree, which can be selected and expanded.
 * @param props - The props accepted by `PanelRow`.
 * @returns The row, followed by its children while it is expanded.
 * @example
 * ```tsx
 * import { PanelRow, StatusIndicator } from '@tanstack/devtools-ui'
 * import { createSignal } from 'solid-js'
 *
 * function Todos() {
 *   const [selected, setSelected] = createSignal<string>()
 *
 *   return (
 *     <PanelRow
 *       id="todos"
 *       label="todos"
 *       selected={selected() === 'todos'}
 *       onSelect={setSelected}
 *       status={<StatusIndicator label="Fresh" tone="success" />}
 *     />
 *   )
 * }
 * ```
 */
export function PanelRow<T extends string | number>(props: RowProps<T>) {
  const { theme } = createTheme()
  const tokens = () => resolveSemanticTheme(theme())
  return (
    <>
      <div
        data-tsd-separator
        data-tsd-selected={props.selected ? 'true' : undefined}
        class={css`
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: ${tokens().gap.tight};
          overflow-wrap: anywhere;
          padding-block: ${tokens().gap.tight};
          border-bottom: 1px solid ${tokens().color.border.decorative};
          &[data-tsd-selected='true'] {
            background: ${tokens().color.state.selectionFill};
            color: ${tokens().color.state.selectionText};
            & button[data-tsd-transparent] {
              color: ${tokens().color.state.selectionText};
              background: transparent;
              border-color: currentColor;
              outline-color: currentColor;
              &:hover,
              &:active {
                text-decoration: underline;
              }
            }
          }
        `}
        style={{ 'padding-inline-start': `${Math.max(0, props.depth ?? 0)}em` }}
      >
        {props.onToggle && (
          <Button
            compact
            ghost
            type="button"
            aria-expanded={props.expanded ? 'true' : 'false'}
            aria-label={`${props.expanded ? 'Collapse' : 'Expand'} ${props.label}`}
            onClick={() => props.onToggle?.(props.id, !props.expanded)}
          >
            {props.expanded ? '−' : '+'}
          </Button>
        )}
        {props.leading}
        {props.onSelect ? (
          <Button
            compact
            type="button"
            variant="secondary"
            ghost={!props.selected}
            aria-pressed={props.selected ? 'true' : 'false'}
            data-tsd-selected={props.selected ? 'true' : undefined}
            onClick={() => props.onSelect?.(props.id)}
          >
            {props.label}
          </Button>
        ) : (
          <span>{props.label}</span>
        )}
        {props.status}
        {props.badges}
        {props.metadata}
        {props.timing}
        {props.actions}
      </div>
      {props.expanded && props.children}
    </>
  )
}

/**
 * Renders pairs of labels and values in a row that wraps, such as the durations of a request.
 * @param props - The props accepted by `PanelTiming`.
 * @returns The description list.
 */
export function PanelTiming(props: {
  /**
   * The pairs, in the order they are shown.
   */
  items: Array<{ label: string; value: JSX.Element }>
}) {
  return (
    <dl
      class={css`
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin: 0;
        & dt,
        & dd {
          display: inline;
          margin: 0;
        }
      `}
    >
      <For each={props.items}>
        {(item) => (
          <div>
            <dt>{item.label}</dt> <dd>{item.value}</dd>
          </div>
        )}
      </For>
    </dl>
  )
}
