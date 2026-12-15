import { Show } from 'solid-js'
import { css } from '../styles/use-styles'
import { Button } from './button'
import { Header } from './header'
import type { JSX } from '@solidjs/web'

export function PanelHeader(props: {
  title: JSX.Element
  logo?: JSX.Element
  version?: JSX.Element
  children?: JSX.Element
  actions?: JSX.Element
  onSettings?: () => void
  onPopout?: () => void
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
