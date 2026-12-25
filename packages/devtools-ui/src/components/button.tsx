import clsx from 'clsx'
import { createMemo, omit } from 'solid-js'
import { createStyles, css } from '../styles/use-styles'
// types
import type { JSX } from '@solidjs/web'

/**
 * The color of a {@link Button}. `primary` and `secondary` both use the neutral color.
 */
export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'danger'
  | 'success'
  | 'info'
  | 'warning'
/**
 * The props accepted by `Button`: the attributes of the `button` element, and the ones below. Use
 * `className` for extra classes, because `class` is ignored.
 */
type ButtonProps = JSX.ButtonHTMLAttributes<HTMLButtonElement> & {
  /**
   * Set this to `true` to use less padding and to let long text wrap.
   * @defaultValue false
   */
  compact?: boolean
  /**
   * The color of the button.
   * @defaultValue 'primary'
   */
  variant?: ButtonVariant
  /**
   * Set this to `true` to show a border and colored text instead of a filled background.
   * @defaultValue false
   */
  outline?: boolean
  /**
   * Set this to `true` to show only colored text, without a border or background. It wins over
   * `outline`.
   * @defaultValue false
   */
  ghost?: boolean
  /**
   * The content of the button.
   */
  children?: any
  /**
   * Classes added to the default styles.
   */
  className?: string
}
/**
 * Renders a button in the devtools style. Inside a form it submits by default, so set `type` to
 * `button` or `reset` for anything else.
 * @param props - The props accepted by `Button`.
 * @returns The `button` element.
 * @example
 * ```tsx
 * import { Button } from '@tanstack/devtools-ui'
 *
 * <Button type="button" variant="danger" outline onClick={() => localStorage.clear()}>
 *   Clear storage
 * </Button>
 * ```
 */
export function Button(props: ButtonProps) {
  const styles = createStyles()

  const native = omit(
    props,
    'compact',
    'variant',
    'outline',
    'ghost',
    'className',
    'children',
  )
  const classes = createMemo(() => {
    const variant = props.variant || 'primary'
    return clsx(
      styles().button.base,
      styles().button.variant(variant, props.outline, props.ghost),
      props.compact &&
        css`
          && {
            padding: 2px 6px;
            max-width: 100%;
            overflow-wrap: anywhere;
          }
        `,
      props.className,
    )
  })

  return (
    <button
      data-tsd-transparent={props.ghost || props.outline ? '' : undefined}
      data-tsd-control
      {...native}
      class={classes()}
    >
      {props.children}
    </button>
  )
}
