import clsx from 'clsx'
import { createMemo, omit } from 'solid-js'
import { createStyles, css } from '../styles/use-styles'
// types
import type { JSX } from '@solidjs/web'

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'danger'
  | 'success'
  | 'info'
  | 'warning'
type ButtonProps = JSX.ButtonHTMLAttributes<HTMLButtonElement> & {
  compact?: boolean
  variant?: ButtonVariant
  outline?: boolean
  ghost?: boolean
  children?: any
  className?: string
}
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
