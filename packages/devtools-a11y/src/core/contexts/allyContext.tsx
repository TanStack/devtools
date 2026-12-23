/** @jsxImportSource @solidjs/web */

import { createTheme } from '@tanstack/devtools-ui'
import {
  createContext,
  createEffect,
  createMemo,
  createSignal,
  createStore,
  deep,
  useContext as getContext,
  onCleanup,
  snapshot,
} from 'solid-js'
import { filterIssuesAboveThreshold, runAudit } from '../utils/ally-audit.utils'
import { mergeConfig, saveConfig } from '../utils/config.utils'
import { clearHighlights, highlightAllIssues } from '../utils/ui.utils'
import type { ParentComponent } from 'solid-js'
// types
import type {
  A11yAuditResult,
  A11yPluginOptions,
  SeverityThreshold,
} from '../types/types'

//
// context state
//

function createAllyValue(props: AllyProviderProps) {
  const { theme } = createTheme()
  const [config, setConfig] =
    createStore<Required<A11yPluginOptions>>(mergeConfig())

  const [allyResult, setAllyResult] = createStore<{
    audit?: A11yAuditResult
    state: 'init' | 'scanning' | 'done'
  }>({ state: 'init' })

  const [impactKey, setImpactKey] = createSignal<SeverityThreshold | 'all'>(
    'all',
  )

  const triggerAllyScan = async () => {
    setAllyResult((result) => {
      result.state = 'scanning'
    })
    clearHighlights()
    const audit = await runAudit(config)
    setAllyResult((result) => {
      result.audit = audit
      result.state = 'done'
    })
  }

  const filteredIssues = createMemo(() => {
    if (allyResult.state !== 'done' || !allyResult.audit?.issues) return []
    let results = allyResult.audit.issues

    results = filterIssuesAboveThreshold(results, config.threshold)

    // removes excluded rules
    if (config.disabledRules.length > 0) {
      results = results.filter(
        (issue) => !config.disabledRules.includes(issue.ruleId),
      )
    }

    // early return if all impacts selected
    if (impactKey() === 'all') return results

    return results.filter((val) => val.impact === impactKey())
  })

  // Closing devtools keeps the panel mounted, so the overlays come off the
  // page while it is closed and are drawn again from the result on reopen.
  createEffect(
    () =>
      config.showOverlays === false || props.devtoolsOpen === false
        ? null
        : allyResult.state === 'done'
          ? { issues: filteredIssues(), theme: theme() }
          : undefined,
    (overlay) => {
      if (overlay === null) clearHighlights()
      else if (overlay) highlightAllIssues(overlay.issues, overlay.theme)
    },
  )

  createEffect(() => snapshot(deep(config)), saveConfig)

  return {
    impactKey,
    setImpactKey,

    filteredIssues,

    triggerAllyScan,

    setConfig,
    config,

    allyResult,
    theme,
  }
}

type ContextType = ReturnType<typeof createAllyValue>

//
// context
//

const AllyContext = createContext<ContextType>()

type AllyProviderProps = {
  devtoolsOpen: boolean
}

export const AllyProvider: ParentComponent<AllyProviderProps> = (props) => {
  const value = createAllyValue(props)
  onCleanup(clearHighlights)

  return <AllyContext value={value}>{props.children}</AllyContext>
}

export function createAllyContext() {
  return getContext(AllyContext)
}
