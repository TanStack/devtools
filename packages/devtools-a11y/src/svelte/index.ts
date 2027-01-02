import * as Devtools from './A11yDevtools'
import * as plugin from './plugin'

/**
 * Renders the accessibility panel on its own, outside the TanStack Devtools. It renders nothing
 * unless `NODE_ENV` is `development`; import it from `@tanstack/devtools-a11y/svelte/production` to
 * use it in other environments.
 *
 * The panel can only be rendered in the browser, and throws during server rendering. In an app that
 * renders on the server, render it after `onMount`. This does not apply to `a11yDevtoolsPlugin` used
 * with `TanStackDevtools`.
 * @example
 * ```svelte
 * <script lang="ts">
 *   import { onMount } from 'svelte'
 *   import { A11yDevtoolsPanel } from '@tanstack/devtools-a11y/svelte'
 *
 *   let mounted = $state(false)
 *
 *   onMount(() => {
 *     mounted = true
 *   })
 * </script>
 *
 * {#if mounted}
 *   <A11yDevtoolsPanel theme="dark" devtoolsOpen />
 * {/if}
 * ```
 */
export const A11yDevtoolsPanel =
  process.env.NODE_ENV !== 'development'
    ? Devtools.A11yDevtoolsPanelNoOp
    : Devtools.A11yDevtoolsPanel

/**
 * Creates the plugin that adds the accessibility panel to the TanStack Devtools. Its tab stays
 * empty unless `NODE_ENV` is `development`; import it from
 * `@tanstack/devtools-a11y/svelte/production` to use it in other environments.
 * @example
 * ```svelte
 * <script lang="ts">
 *   import { TanStackDevtools } from '@tanstack/svelte-devtools'
 *   import { a11yDevtoolsPlugin } from '@tanstack/devtools-a11y/svelte'
 *
 *   const plugins = [a11yDevtoolsPlugin()]
 * </script>
 *
 * <TanStackDevtools {plugins} />
 * ```
 */
export const a11yDevtoolsPlugin =
  process.env.NODE_ENV !== 'development'
    ? plugin.a11yDevtoolsNoOpPlugin
    : plugin.a11yDevtoolsPlugin

export type { A11yDevtoolsSvelteInit } from './A11yDevtools'
