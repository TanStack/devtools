import { createSveltePanel } from '@tanstack/devtools-utils/svelte'
import { A11yDevtoolsCore } from '../../core/production'
// type
import type { DevtoolsPanelProps } from '@tanstack/devtools-utils/svelte'

/**
 * The props accepted by `A11yDevtoolsPanel`.
 */
export interface A11yDevtoolsSvelteInit extends DevtoolsPanelProps {}

/**
 * Renders the accessibility panel on its own, outside the TanStack Devtools, in every environment.
 *
 * The panel can only be rendered in the browser, and throws during server rendering. In an app that
 * renders on the server, render it after `onMount`. This does not apply to `a11yDevtoolsPlugin` used
 * with `TanStackDevtools`.
 * @example
 * ```svelte
 * <script lang="ts">
 *   import { onMount } from 'svelte'
 *   import { A11yDevtoolsPanel } from '@tanstack/devtools-a11y/svelte/production'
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
const [A11yDevtoolsPanel] = createSveltePanel(A11yDevtoolsCore)

export { A11yDevtoolsPanel }
