/** @jsxImportSource @solidjs/web */

import { Button, Header, MainPanel } from '@tanstack/devtools-ui'
import { Match, Show, Switch, createMemo, createSignal } from 'solid-js'
import { createAllyContext } from '../contexts/allyContext'
import { createStyles } from '../styles/styles'
import { RULE_SET_LABELS, SEVERITY_LABELS } from '../utils/ui.utils'
import { A11yIssueList } from './IssueList'
import { A11ySettingsOverlay } from './Settings'

/**
 * Renders the panel: the header with the audit actions, the status bar, and the issues or the
 * settings.
 * @returns The panel, which needs an `AllyProvider` above it.
 */
export function Shell() {
  const styles = createStyles()

  // ally context
  const {
    filteredIssues,
    allyResult,
    config,
    toggleOverlays,
    triggerAllyScan,
  } = createAllyContext()

  // ui state
  const [displaySettings, setDisplaySettings] = createSignal<boolean>(false)

  const handleExport = (format: 'json' | 'csv') => {
    const audit = allyResult.audit
    if (!audit) return
    // Keep export logic in runtime via event -> overlay? export is still a direct helper.
    // We keep this import local to avoid pulling export code into the runtime module.

    void import('../utils/export-audit.utils').then((m) =>
      m.exportAuditResults(audit, { format }),
    )
  }

  // An empty message is still a failure
  const auditFailed = () => allyResult.audit?.error !== undefined

  const showOverlayState = createMemo(() => config.showOverlays)

  return (
    <MainPanel class={styles().root} withPadding={false} data-tsd-surface>
      <Header class={styles().header} data-tsd-surface>
        <div class={styles().headerTitleRow}>
          <h2 class={styles().headerTitle}>Accessibility Audit</h2>

          <Show
            when={
              allyResult.state === 'done' &&
              !auditFailed() &&
              !allyResult.audit?.noRulesRun
            }
          >
            <span class={styles().headerSub}>
              {`${filteredIssues().length} issue${filteredIssues().length !== 1 ? 's' : ''}`}
            </span>
          </Show>
        </div>

        <div class={styles().headerActions}>
          <Button
            variant="primary"
            onClick={triggerAllyScan}
            disabled={allyResult.state === 'scanning'}
          >
            {allyResult.state === 'scanning' ? 'Scanning...' : 'Run Audit'}
          </Button>

          <Show
            when={
              allyResult.state === 'done' &&
              allyResult.audit &&
              allyResult.audit.issues.length > 0
            }
          >
            <div class={styles().buttonRow}>
              <Button
                variant="secondary"
                outline
                onClick={() => handleExport('json')}
              >
                Export JSON
              </Button>

              <Button
                variant="secondary"
                outline
                onClick={() => handleExport('csv')}
              >
                Export CSV
              </Button>
            </div>

            <Button
              data-tsd-selected={showOverlayState() ? 'true' : undefined}
              variant={showOverlayState() ? 'success' : 'warning'}
              onClick={toggleOverlays}
            >
              {showOverlayState() ? 'Hide' : 'Show'} Overlays
            </Button>
          </Show>
        </div>
      </Header>

      <div class={styles().statusBar} data-tsd-surface data-tsd-separator>
        <span>
          <Show when={allyResult.state === 'done'}>
            {`${SEVERITY_LABELS[config.threshold]}+ | ${RULE_SET_LABELS[config.ruleSet]}`}

            <Show when={config.disabledRules.length > 0}>
              {` | ${config.disabledRules.length} rule(s) disabled`}
            </Show>
          </Show>
        </span>

        <div class={styles().statusSpacer} />

        <Button
          variant="secondary"
          outline
          onClick={() => setDisplaySettings(true)}
        >
          Settings
        </Button>
      </div>

      <div class={styles().content} data-tsd-surface>
        <Switch>
          <Match when={allyResult.state === 'init'}>
            <div class={styles().emptyState} data-tsd-surface>
              <p class={styles().emptyPrimary}>No audit results yet</p>

              <p class={styles().emptySecondary}>
                Click "Run Audit" to scan for accessibility issues
              </p>
            </div>
          </Match>

          <Match when={allyResult.state === 'done' && auditFailed()}>
            <div class={styles().errorState} role="alert" data-tsd-surface>
              <p class={styles().errorTitle}>Audit failed</p>

              <p class={styles().errorSub}>{allyResult.audit!.error}</p>

              <p class={styles().errorSub}>Click "Run Audit" to try again</p>
            </div>
          </Match>

          <Match
            when={allyResult.state === 'done' && allyResult.audit?.noRulesRun}
          >
            <div class={styles().emptyState} data-tsd-surface>
              <p class={styles().emptyPrimary}>No rules were checked</p>

              <p class={styles().emptySecondary}>
                Enable rules in Settings, then click "Run Audit"
              </p>
            </div>
          </Match>

          <Match
            when={
              allyResult.state === 'done' &&
              allyResult.audit &&
              allyResult.audit.issues.length === 0
            }
          >
            <div class={styles().successState} data-tsd-surface>
              <p class={styles().successTitle}>
                No accessibility issues found!
              </p>

              <p class={styles().successSub}>
                Scanned in {allyResult.audit!.duration.toFixed(0)}ms
              </p>
            </div>
          </Match>

          <Match when={allyResult.audit && allyResult.audit.issues.length > 0}>
            <A11yIssueList />
          </Match>
        </Switch>
      </div>

      <Show when={displaySettings()}>
        <A11ySettingsOverlay onClose={() => setDisplaySettings(false)} />
      </Show>
    </MainPanel>
  )
}
