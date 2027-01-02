import { createSveltePanel } from '@tanstack/devtools-utils/svelte'
import { A11yDevtoolsCore } from '../core'
// type
import type { DevtoolsPanelProps } from '@tanstack/devtools-utils/svelte'

/**
 * The props accepted by `A11yDevtoolsPanel`.
 */
export interface A11yDevtoolsSvelteInit extends DevtoolsPanelProps {}

const [A11yDevtoolsPanel, A11yDevtoolsPanelNoOp] =
  createSveltePanel(A11yDevtoolsCore)

export { A11yDevtoolsPanel, A11yDevtoolsPanelNoOp }
