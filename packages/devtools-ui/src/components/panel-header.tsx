import { Show } from 'solid-js'
import { css } from '../styles/use-styles'
import { Button } from './button'
import { Header } from './header'
import type { JSX } from '@solidjs/web'

/**
 * Renders the header of a panel: the logo, title, version, children and actions in that order,
 * followed by a button for each callback that is set.
 * @param props - The props accepted by `PanelHeader`.
 * @returns The `header` element.
 * @example
 * ```tsx
 * import { PanelHeader } from '@tanstack/devtools-ui'
 *
 * function QueryHeader(props: { onClose: () => void }) {
 *   return <PanelHeader title="Query" version="v5" onClose={props.onClose} />
 * }
 * ```
 */
export function PanelHeader(props: {
  /**
   * The title, shown in bold.
   */
  title: JSX.Element
  /**
   * The logo in front of the title.
   */
  logo?: JSX.Element
  /**
   * The version shown after the title.
   */
  version?: JSX.Element
  /**
   * The content between the version and the actions.
   */
  children?: JSX.Element
  /**
   * Controls shown before the built-in buttons.
   */
  actions?: JSX.Element
  /**
   * Adds a "Settings" button and is called when it is clicked.
   */
  onSettings?: () => void
  /**
   * Adds a "Pop out" button and is called when it is clicked.
   */
  onPopout?: () => void
  /**
   * Adds a "Close" button and is called when it is clicked.
   */
  onClose?: () => void
}) {
  return (
    <Header
      class={css`
        flex-wrap: wrap;
        overflow-wrap: anywhere;
        & > * {
          min-width: 0;
        }
      `}
    >
      {props.logo}
      <strong>{props.title}</strong>
      {props.version}
      {props.children}
      {props.actions}
      <Show when={props.onSettings}>
        <Button type="button" onClick={() => props.onSettings?.()}>
          Settings
        </Button>
      </Show>
      <Show when={props.onPopout}>
        <Button type="button" onClick={() => props.onPopout?.()}>
          Pop out
        </Button>
      </Show>
      <Show when={props.onClose}>
        <Button type="button" onClick={() => props.onClose?.()}>
          Close
        </Button>
      </Show>
    </Header>
  )
}
