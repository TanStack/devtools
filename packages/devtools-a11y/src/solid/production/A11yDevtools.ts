import { createSolidPanel } from '@tanstack/devtools-utils/solid'
import { A11yDevtoolsCore } from '../../core/production'
import type { DevtoolsPanelProps } from '@tanstack/devtools-utils/solid'

const [A11yDevtoolsPanel] = createSolidPanel(A11yDevtoolsCore)

/**
 * The props accepted by `A11yDevtoolsPanel`.
 */
export interface A11yDevtoolsSolidInit extends DevtoolsPanelProps {}

export { A11yDevtoolsPanel }
