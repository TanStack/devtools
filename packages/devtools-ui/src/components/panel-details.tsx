import { css } from '../styles/use-styles'
import { Section, SectionDescription, SectionTitle } from './section'
import type { JSX } from '@solidjs/web'

/**
 * Renders a titled section for the item that is selected in a panel.
 * @param props - The props accepted by `PanelDetails`.
 * @returns The section.
 * @example
 * ```tsx
 * import { DetailRow, PanelDetails } from '@tanstack/devtools-ui'
 *
 * <PanelDetails title="Query" description="Fetched 2 seconds ago">
 *   <DetailRow label="Status" value="success" />
 * </PanelDetails>
 * ```
 */
export function PanelDetails(props: {
  /**
   * The heading of the section.
   */
  title: string
  /**
   * The text below the heading. Nothing is rendered for it when it is empty.
   */
  description?: string
  /**
   * Controls shown between the description and the children.
   */
  actions?: JSX.Element
  /**
   * The content at the end of the section.
   */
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

/**
 * Renders a label with its value next to it. The value wraps below the label when there is no room.
 * @param props - The props accepted by `DetailRow`.
 * @returns The description list that holds the pair.
 */
export function DetailRow(props: {
  /**
   * The name shown before the value.
   */
  label: string
  /**
   * The text or element shown after the label.
   */
  value: JSX.Element
}) {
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

/**
 * Renders a section with a message, for a panel that has nothing to show.
 * @param props - The props accepted by `PanelEmptyState`.
 * @returns The section.
 */
export function PanelEmptyState(props: {
  /**
   * The message, and any controls that help to fill the panel.
   */
  children: JSX.Element
}) {
  return <Section>{props.children}</Section>
}
