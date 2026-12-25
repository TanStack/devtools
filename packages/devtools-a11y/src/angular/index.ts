'use client'

import { isDevMode } from '@angular/core'
import * as Devtools from './A11yDevtools'
import * as plugin from './plugin'

/**
 * Creates the function that renders the accessibility panel into a host element, for use as the
 * `render` of a devtools plugin. It creates nothing unless Angular runs in development mode; import
 * it from `@tanstack/devtools-a11y/angular/production` to use it in other environments.
 */
export const A11yDevtoolsPanel = !isDevMode()
  ? Devtools.A11yDevtoolsPanelNoOp
  : Devtools.A11yDevtoolsPanel

/**
 * Creates the plugin that adds the accessibility panel to the TanStack Devtools. Its tab stays
 * empty unless Angular runs in development mode; import it from
 * `@tanstack/devtools-a11y/angular/production` to use it in other environments.
 * @example
 * ```ts
 * import { Component, signal } from '@angular/core'
 * import { TanStackDevtools } from '@tanstack/angular-devtools'
 * import { a11yDevtoolsPlugin } from '@tanstack/devtools-a11y/angular'
 * import type { TanStackDevtoolsAngularPlugin } from '@tanstack/angular-devtools'
 *
 * @Component({
 *   selector: 'app-root',
 *   imports: [TanStackDevtools],
 *   template: `<tanstack-devtools [plugins]="plugins()" />`,
 * })
 * export class App {
 *   readonly plugins = signal<Array<TanStackDevtoolsAngularPlugin>>([
 *     a11yDevtoolsPlugin(),
 *   ])
 * }
 * ```
 */
export const a11yDevtoolsPlugin = !isDevMode()
  ? plugin.a11yDevtoolsNoOpPlugin
  : plugin.a11yDevtoolsPlugin

export type { A11yDevtoolsAngularInit } from './A11yDevtools'
