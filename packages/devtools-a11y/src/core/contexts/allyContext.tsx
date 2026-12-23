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
import {
  clearHighlights,
  highlightAllIssues,
  updateOverlayTheme,
} from '../utils/ui.utils'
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

  // The id of the issue picked in the list, or '' when none is.
  const [selectedIssueId, setSelectedIssueId] = createSignal('')

  const triggerAllyScan = async () => {
    setSelectedIssueId('')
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

  const toggleOverlays = () => {
    if (config.showOverlays) setSelectedIssueId('')
    setConfig((c) => {
      c.showOverlays = !c.showOverlays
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

  // A selected issue that the filters hide no longer counts as selected.
  const selectedIssue = createMemo(() =>
    filteredIssues().find((issue) => issue.id === selectedIssueId()),
  )

  // Closing devtools, or showing another tab of the same group, keeps the
  // panel mounted, so the overlays come off the page while it is hidden and
  // are drawn again from the result when it is shown. A selected issue is
  // drawn alone, so a redraw keeps it the only highlight. Hiding overlays
  // clears the selection, but an issue selected after that is still drawn.
  // A memo, because a theme change can re-run this with the same values, and
  // an effect applies again even then. That redraw would query every issue
  // selector again.
  const overlayIssues = createMemo(() => {
    if (props.devtoolsOpen === false || props.visible === false) return null
    // Read before the early return, so showing overlays always redraws.
    const showOverlays = config.showOverlays
    const selected = selectedIssue()
    if (selected) return [selected]
    if (!showOverlays) return null
    return allyResult.state === 'done' ? filteredIssues() : undefined
  })
  createEffect(overlayIssues, (issues) => {
    if (issues === null) clearHighlights()
    else if (issues) highlightAllIssues(issues, theme())
  })

  // The theme only recolors the overlays that are already drawn.
  createEffect(theme, updateOverlayTheme)

  createEffect(() => snapshot(deep(config)), saveConfig)

  return {
    impactKey,
    setImpactKey,

    filteredIssues,

    selectedIssueId,
    setSelectedIssueId,

    triggerAllyScan,
    toggleOverlays,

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
  visible?: boolean
}

export const AllyProvider: ParentComponent<AllyProviderProps> = (props) => {
  const value = createAllyValue(props)
  onCleanup(clearHighlights)

  return <AllyContext value={value}>{props.children}</AllyContext>
}

export function createAllyContext() {
  return getContext(AllyContext)
}
