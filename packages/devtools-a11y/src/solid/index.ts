import * as Devtools from './A11yDevtools'
import * as plugin from './plugin'

/**
 * Renders the accessibility panel on its own, outside the TanStack Devtools. It renders nothing
 * unless `NODE_ENV` is `development`; import it from `@tanstack/devtools-a11y/solid/production` to
 * use it in other environments.
 * @example
 * ```tsx
 * import { A11yDevtoolsPanel } from '@tanstack/devtools-a11y/solid'
 *
 * function App() {
 *   return <A11yDevtoolsPanel theme="dark" devtoolsOpen />
 * }
 * ```
 */
export const A11yDevtoolsPanel =
  process.env.NODE_ENV !== 'development'
    ? Devtools.A11yDevtoolsPanelNoOp
    : Devtools.A11yDevtoolsPanel

/**
 * Creates the plugin that adds the accessibility panel to the TanStack Devtools. Its tab stays
 * empty unless `NODE_ENV` is `development`; import it from
 * `@tanstack/devtools-a11y/solid/production` to use it in other environments.
 * @example
 * ```tsx
 * import { TanStackDevtools } from '@tanstack/solid-devtools'
 * import { a11yDevtoolsPlugin } from '@tanstack/devtools-a11y/solid'
 *
 * function App() {
 *   return <TanStackDevtools plugins={[a11yDevtoolsPlugin()]} />
 * }
 * ```
 */
export const a11yDevtoolsPlugin =
  process.env.NODE_ENV !== 'development'
    ? plugin.a11yDevtoolsNoOpPlugin
    : plugin.a11yDevtoolsPlugin

export type { A11yDevtoolsSolidInit } from './A11yDevtools'
