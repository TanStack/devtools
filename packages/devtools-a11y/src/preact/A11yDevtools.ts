import { createPreactPanel } from '@tanstack/devtools-utils/preact'
import { A11yDevtoolsCore } from '../core'
// type
import type { DevtoolsPanelProps } from '@tanstack/devtools-utils/preact'

/**
 * The props accepted by `A11yDevtoolsPanel`.
 */
export interface A11yDevtoolsPreactInit extends DevtoolsPanelProps {}

const [A11yDevtoolsPanel, A11yDevtoolsPanelNoOp] =
  createPreactPanel(A11yDevtoolsCore)

export { A11yDevtoolsPanel, A11yDevtoolsPanelNoOp }
