import { createSolidPanel } from '@tanstack/devtools-utils/solid'
import { A11yDevtoolsCore } from '../core'
import type { DevtoolsPanelProps } from '@tanstack/devtools-utils/solid'

const [A11yDevtoolsPanel, A11yDevtoolsPanelNoOp] =
  createSolidPanel(A11yDevtoolsCore)

/**
 * The props accepted by `A11yDevtoolsPanel`.
 */
export interface A11yDevtoolsSolidInit extends DevtoolsPanelProps {}

export { A11yDevtoolsPanel, A11yDevtoolsPanelNoOp }
