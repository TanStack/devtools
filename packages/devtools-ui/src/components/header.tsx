import clsx from 'clsx'
import { omit } from 'solid-js'
import { createStyles } from '../styles/use-styles'
import type { JSX } from '@solidjs/web'

/**
 * Renders the bar at the top of a panel, with its children spread over the full width.
 * @param props - The attributes of the `header` element. A `class` is added to the default styles.
 * @returns The `header` element.
 * @example
 * ```tsx
 * import { Header, HeaderLogo } from '@tanstack/devtools-ui'
 *
 * <Header>
 *   <HeaderLogo flavor={{ light: '#ea4037', dark: '#ff4154' }}>
 *     TanStack Query
 *   </HeaderLogo>
 * </Header>
 * ```
 */
export function Header(props: JSX.IntrinsicElements['header']) {
  const styles = createStyles()
  const rest = omit(props, 'children', 'class')
  return (
    <header
      data-tsd-surface
      data-tsd-separator
      class={clsx(styles().header.row, 'tsqd-header', props.class)}
      {...rest}
    >
      {props.children}
    </header>
  )
}

/**
 * Renders the word "TANSTACK" as a button, with the name of the library below it.
 * @param props - The props accepted by `HeaderLogo`.
 * @returns The button in its container.
 */
export function HeaderLogo(props: {
  /**
   * The name of the library.
   */
  children: JSX.Element
  /**
   * The CSS color of the name in each theme.
   */
  flavor: {
    /**
     * The color in the light theme.
     */
    light: string
    /**
     * The color in the dark theme.
     */
    dark: string
  }
  /**
   * Called when the logo is clicked.
   */
  onClick?: JSX.EventHandler<HTMLButtonElement, MouseEvent>
}) {
  const styles = createStyles()
  return (
    <div class={styles().header.logoAndToggleContainer}>
      <button
        data-tsd-control
        class={clsx(styles().header.logo)}
        onClick={(event) => props.onClick?.call(event.currentTarget, event)}
      >
        <span class={clsx(styles().header.tanstackLogo)}>TANSTACK</span>
        <span
          class={clsx(
            styles().header.flavorLogo(props.flavor.light, props.flavor.dark),
          )}
        >
          {props.children}
        </span>
      </button>
    </div>
  )
}
