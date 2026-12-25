import clsx from 'clsx'
import { createStyles } from '../styles/use-styles'
import type { JSX } from '@solidjs/web'

/**
 * The props accepted by `MainPanel`. Of the `div` attributes, only `class` and `children` are used.
 */
type PanelProps = JSX.IntrinsicElements['div'] & {
  /**
   * The content of the panel.
   */
  children?: any
  /**
   * Classes added to the panel, just like `class`.
   */
  className?: string
  /**
   * Set this to `true` to add a padding of 16 pixels.
   * @defaultValue false
   */
  withPadding?: boolean
}

/**
 * Renders the scrollable area that a devtools panel puts its content in. It takes the full height
 * of its parent.
 * @param props - The props accepted by `MainPanel`.
 * @returns The `div` element.
 * @example
 * ```tsx
 * import { MainPanel, Section } from '@tanstack/devtools-ui'
 *
 * <MainPanel withPadding>
 *   <Section>No queries yet</Section>
 * </MainPanel>
 * ```
 */
export const MainPanel = (props: PanelProps) => {
  const styles = createStyles()

  return (
    <div
      data-tsd-surface
      class={clsx(
        styles().mainPanel.panel(Boolean(props.withPadding)),
        props.className,
        props.class,
      )}
    >
      {props.children}
    </div>
  )
}
