'use client'

import { isDevMode } from '@angular/core'
import * as Devtools from './A11yDevtools'
import * as plugin from './plugin'

// Type the root exports as the real panel and plugin so they match the
// `production` entry. The no-op variants are only swapped in at runtime.
export const A11yDevtoolsPanel = (
  !isDevMode() ? Devtools.A11yDevtoolsPanelNoOp : Devtools.A11yDevtoolsPanel
) as typeof Devtools.A11yDevtoolsPanel

export const a11yDevtoolsPlugin = (
  !isDevMode() ? plugin.a11yDevtoolsNoOpPlugin : plugin.a11yDevtoolsPlugin
) as typeof plugin.a11yDevtoolsPlugin

export type { A11yDevtoolsAngularInit } from './A11yDevtools'
