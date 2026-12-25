import clsx from 'clsx'
import { omit } from 'solid-js'
import { createStyles } from '../styles/use-styles'
import type { JSX } from '@solidjs/web'

/**
 * Renders a bordered box that groups related content in a panel.
 * @param props - The attributes of the `section` element. A `class` is added to the default styles.
 * @returns The `section` element.
 * @example
 * ```tsx
 * import { Section, SectionDescription, SectionTitle } from '@tanstack/devtools-ui'
 *
 * <Section>
 *   <SectionTitle>Cache</SectionTitle>
 *   <SectionDescription>Entries that are kept in memory.</SectionDescription>
 * </Section>
 * ```
 */
export const Section = (props: JSX.IntrinsicElements['section']) => {
  const styles = createStyles()
  const rest = omit(props, 'children', 'class')
  return (
    <section
      data-tsd-surface
      class={clsx(styles().section.main, props.class)}
      {...rest}
    >
      {props.children}
    </section>
  )
}

/**
 * Renders the heading of a {@link Section}, with a line below it.
 * @param props - The attributes of the `h3` element. A `class` is added to the default styles.
 * @returns The `h3` element.
 */
export const SectionTitle = (props: JSX.IntrinsicElements['h3']) => {
  const styles = createStyles()
  const rest = omit(props, 'children', 'class')
  return (
    <h3
      data-tsd-separator
      class={clsx(styles().section.title, props.class)}
      {...rest}
    >
      {props.children}
    </h3>
  )
}

/**
 * Renders a paragraph of smaller, dimmed text that explains a {@link Section}.
 * @param props - The attributes of the `p` element. A `class` is added to the default styles.
 * @returns The `p` element.
 */
export const SectionDescription = (props: JSX.IntrinsicElements['p']) => {
  const styles = createStyles()
  const rest = omit(props, 'children', 'class')
  return (
    <p class={clsx(styles().section.description, props.class)} {...rest}>
      {props.children}
    </p>
  )
}

/**
 * Renders an 18 pixel box that sizes an SVG icon to fit, usually inside a {@link SectionTitle}.
 * @param props - The attributes of the `span` element. A `class` is added to the default styles.
 * @returns The `span` element.
 */
export const SectionIcon = (props: JSX.IntrinsicElements['span']) => {
  const styles = createStyles()
  const rest = omit(props, 'children', 'class')
  return (
    <span class={clsx(styles().section.icon, props.class)} {...rest}>
      {props.children}
    </span>
  )
}
