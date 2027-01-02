import { createPreactPlugin } from '@tanstack/devtools-utils/preact'
import { A11yDevtoolsPanel } from './A11yDevtools'

const [a11yDevtoolsPlugin, a11yDevtoolsNoOpPlugin] = createPreactPlugin({
  name: 'TanStack A11y',
  Component: A11yDevtoolsPanel,
})

export { a11yDevtoolsPlugin, a11yDevtoolsNoOpPlugin }
