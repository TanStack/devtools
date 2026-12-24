import { For } from 'solid-js'
import { resolveSemanticTheme } from '../styles/semantic-theme'
import { css } from '../styles/use-styles'
import { Button } from './button'
import { createTheme } from './theme'
import type { JSX } from '@solidjs/web'
import type { StatusRole } from '../styles/semantic-theme'

interface StatusProps {
  label: string
  tone?: StatusRole
}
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

export function StatusCount(
  props: StatusProps & {
    count: number
    selected?: boolean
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

interface RowProps<T> {
  id: T
  label: string
  selected?: boolean
  onSelect?: (id: NoInfer<T>) => void
  depth?: number
  expanded?: boolean
  onToggle?: (id: NoInfer<T>, next: boolean) => void
  leading?: JSX.Element
  status?: JSX.Element
  badges?: JSX.Element
  metadata?: JSX.Element
  timing?: JSX.Element
  actions?: JSX.Element
  children?: JSX.Element
}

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

export function PanelTiming(props: {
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
