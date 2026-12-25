import {
  createContext,
  createSignal,
  useContext as getContext,
  onSettled,
} from 'solid-js'
import { ensureDevtoolsStyles } from '../styles/semantic-theme'
import type { JSX } from '@solidjs/web'
import type { Accessor } from 'solid-js'

/**
 * The color schemes that the devtools UI can be shown in.
 */
export type TanStackDevtoolsTheme = 'light' | 'dark'

/**
 * The value returned by `createTheme`.
 */
type ThemeContextValue = {
  /**
   * Returns the current theme.
   */
  theme: Accessor<TanStackDevtoolsTheme>
  /**
   * Changes the theme for everything below the provider, until the `theme` prop of the provider
   * changes.
   */
  setTheme: (theme: TanStackDevtoolsTheme) => void
}
const ThemeContext = createContext<ThemeContextValue>()

/**
 * Provides the theme to the components of this package, which throw without it. It also adds the
 * devtools fonts and the styles for forced colors to the document it is rendered in.
 * @param props - The props accepted by `ThemeContextProvider`.
 * @returns The children in a `span` that does not affect the layout.
 * @example
 * ```tsx
 * import { Button, ThemeContextProvider } from '@tanstack/devtools-ui'
 *
 * <ThemeContextProvider theme="dark">
 *   <Button>Refetch</Button>
 * </ThemeContextProvider>
 * ```
 */
export const ThemeContextProvider = (props: {
  /**
   * The elements that use the theme.
   */
  children: JSX.Element
  /**
   * The theme to use. When it changes, it replaces a theme set with `setTheme`.
   */
  theme: TanStackDevtoolsTheme
}) => {
  // Follows `props.theme`, and `setTheme` overrides it until the prop changes.
  const [theme, setTheme] = createSignal<TanStackDevtoolsTheme>(
    () => props.theme,
  )
  let container: HTMLSpanElement | undefined
  onSettled(() => {
    if (container) ensureDevtoolsStyles(container.ownerDocument)
  })
  return (
    <ThemeContext value={{ theme, setTheme }}>
      <span ref={container} style={{ display: 'contents' }}>
        {props.children}
      </span>
    </ThemeContext>
  )
}

/**
 * Returns the theme of the closest {@link ThemeContextProvider} and a function to change it. It
 * throws when there is no provider.
 * @returns The `theme` accessor and the `setTheme` function.
 * @example
 * ```tsx
 * import { Button, createTheme } from '@tanstack/devtools-ui'
 *
 * function ThemeToggle() {
 *   const { theme, setTheme } = createTheme()
 *
 *   return (
 *     <Button onClick={() => setTheme(theme() === 'dark' ? 'light' : 'dark')}>
 *       {theme()}
 *     </Button>
 *   )
 * }
 * ```
 */
export function createTheme() {
  return getContext(ThemeContext)
}
