import { createSveltePlugin } from '@tanstack/devtools-utils/svelte'
import { A11yDevtoolsPanel } from './A11yDevtools'

const [a11yDevtoolsPlugin] = createSveltePlugin({
  name: 'TanStack A11y',
  Component: A11yDevtoolsPanel,
})

export { a11yDevtoolsPlugin }
