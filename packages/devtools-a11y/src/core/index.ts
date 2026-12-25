'use client'

import * as Devtools from './core'

/**
 * The `A11yDevtoolsCore` mounts the accessibility panel into an element, without a framework
 * adapter. It does nothing unless `NODE_ENV` is `development`; import it from
 * `@tanstack/devtools-a11y/core/production` to use it in other environments.
 * @example
 * ```ts
 * import { A11yDevtoolsCore } from '@tanstack/devtools-a11y/core'
 *
 * const devtools = new A11yDevtoolsCore()
 * await devtools.mount(document.getElementById('a11y-panel')!, {
 *   theme: 'dark',
 *   devtoolsOpen: true,
 * })
 *
 * devtools.unmount()
 * ```
 */
export const A11yDevtoolsCore =
  process.env.NODE_ENV !== 'development'
    ? Devtools.A11yDevtoolsCoreNoOp
    : Devtools.A11yDevtoolsCore

export type { A11yDevtoolsInit } from './core'
