import { createSveltePlugin } from '@tanstack/devtools-utils/svelte'
import { A11yDevtoolsPanel } from './A11yDevtools'

const [a11yDevtoolsPlugin, a11yDevtoolsNoOpPlugin] = createSveltePlugin({
  name: 'TanStack A11y',
  Component: A11yDevtoolsPanel,
})

export { a11yDevtoolsPlugin, a11yDevtoolsNoOpPlugin }
