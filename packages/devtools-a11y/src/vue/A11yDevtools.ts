import { createVuePanel } from '@tanstack/devtools-utils/vue'
import { A11yDevtoolsCore } from '../core'
// type
import type { DevtoolsPanelProps } from '@tanstack/devtools-utils/vue'

/**
 * The props accepted by `A11yDevtoolsPanel`.
 */
export interface A11yDevtoolsVueInit extends DevtoolsPanelProps {}

const [A11yDevtoolsPanel, A11yDevtoolsPanelNoOp] =
  createVuePanel(A11yDevtoolsCore)

export { A11yDevtoolsPanel, A11yDevtoolsPanelNoOp }
