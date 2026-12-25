import { Show } from 'solid-js'
import { createStyles } from '../styles/use-styles'
import type { tokens } from '../styles/tokens'

/**
 * Renders a small button with a colored dot, a label and an optional count.
 * @param props - The props accepted by `Tag`.
 * @returns The `button` element.
 * @example
 * ```tsx
 * import { Tag } from '@tanstack/devtools-ui'
 *
 * <Tag color="green" label="Fresh" count={3} />
 * ```
 */
export const Tag = (props: {
  /**
   * The color of the dot. Red, yellow and green use the colors for errors, warnings and success,
   * and blue, cyan and teal the one for information. All other colors look neutral.
   */
  color: keyof typeof tokens.colors
  /**
   * The text next to the dot.
   */
  label: string
  /**
   * The number after the label. It is hidden when it is 0 or less.
   */
  count?: number
  /**
   * Set this to `true` to disable the button.
   * @defaultValue false
   */
  disabled?: boolean
}) => {
  const styles = createStyles()
  return (
    <button
      data-tsd-control
      disabled={props.disabled}
      class={styles().tag.base}
    >
      <span class={styles().tag.dot(props.color)} />
      <span class={styles().tag.label}>{props.label}</span>

      <Show when={props.count && props.count > 0}>
        <span class={styles().tag.count}>{props.count}</span>
      </Show>
    </button>
  )
}
