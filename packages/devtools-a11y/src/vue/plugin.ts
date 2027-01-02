import { createVuePlugin } from '@tanstack/devtools-utils/vue'
import { A11yDevtoolsPanel } from './A11yDevtools'

const [a11yDevtoolsPlugin, a11yDevtoolsNoOpPlugin] = createVuePlugin({
  name: 'TanStack A11y',
  Component: A11yDevtoolsPanel,
})

export { a11yDevtoolsPlugin, a11yDevtoolsNoOpPlugin }
