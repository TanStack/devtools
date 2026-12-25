/** @jsxImportSource @solidjs/web */

import { constructCoreClass } from '@tanstack/devtools-utils/solid'

/**
 * The options of `A11yDevtoolsCore`. There are none.
 */
export interface A11yDevtoolsInit {}

const [A11yDevtoolsCore, A11yDevtoolsCoreNoOp] = constructCoreClass(
  () => import('./components'),
)

export { A11yDevtoolsCore, A11yDevtoolsCoreNoOp }
