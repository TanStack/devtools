import { css } from '../styles/use-styles'
import { Section, SectionDescription, SectionTitle } from './section'
import type { JSX } from '@solidjs/web'

export function PanelDetails(props: {
  title: string
  description?: string
  actions?: JSX.Element
  children?: JSX.Element
}) {
  return (
    <Section
      class={css`
        overflow-wrap: anywhere;
        min-width: 0;
      `}
    >
      <SectionTitle>{props.title}</SectionTitle>
      {props.description && (
        <SectionDescription>{props.description}</SectionDescription>
      )}
      {props.actions}
      {props.children}
    </Section>
  )
}

export function DetailRow(props: { label: string; value: JSX.Element }) {
  return (
    <dl
      class={css`
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin: 0;
        overflow-wrap: anywhere;
        & dd {
          margin: 0;
          min-width: 0;
        }
      `}
    >
      <dt>{props.label}</dt>
      <dd>{props.value}</dd>
    </dl>
  )
}

export function PanelEmptyState(props: { children: JSX.Element }) {
  return <Section>{props.children}</Section>
}
