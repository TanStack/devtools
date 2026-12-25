/** @jsxImportSource @solidjs/web */

import { For, Show } from 'solid-js'
import { createAllyContext } from '../contexts/allyContext'
import { createStyles } from '../styles/styles'
import { IMPACTS } from '../utils/ally-audit.utils'
import { SEVERITY_LABELS, scrollToElement } from '../utils/ui.utils'
import { A11yIssueCard } from './IssueCard'

/**
 * Renders the filtered issues grouped by severity, below a button for each severity that shows only
 * its issues. Selecting an issue scrolls to its element, and selecting it again deselects it.
 * @returns The severity buttons and the issue cards.
 */
export function A11yIssueList() {
  // hooks
  const styles = createStyles()
  const ally = createAllyContext()

  // handlers
  // The overlays follow the selection in the context: a selected issue is
  // drawn alone, and deselecting it draws every issue again.
  const handleIssueClick = (issueId: string) => {
    if (ally.selectedIssueId() === issueId) {
      ally.setSelectedIssueId('')
      return
    }

    ally.setSelectedIssueId(issueId)

    const issue = ally.filteredIssues().find((i) => i.id === issueId)
    issue?.nodes.some((node) => node.selector && scrollToElement(node.selector))
  }

  return (
    <div data-tsd-surface>
      <div class={styles().summaryGrid} data-tsd-surface>
        <For each={IMPACTS}>
          {(impact) => {
            // Count issues from the reactive filteredIssues memo so counts update when config.threshold changes
            const issuesForImpact = () =>
              ally.filteredIssues().filter((issue) => issue.impact === impact)
            const count = () => issuesForImpact().length || 0

            const active = () => ally.impactKey() === impact

            return (
              <button
                data-tsd-control
                data-tsd-selected={active() ? 'true' : undefined}
                class={[
                  styles().summaryButton,
                  {
                    [styles().summaryButtonActive(impact)]: active(),
                  },
                ]}
                onClick={() => {
                  ally.setImpactKey(
                    ally.impactKey() === impact ? 'all' : impact,
                  )

                  ally.setSelectedIssueId('')
                }}
              >
                <div class={styles().summaryCount(impact)}>{count()}</div>
                <div class={styles().summaryLabel}>
                  {SEVERITY_LABELS[impact]}
                </div>
              </button>
            )
          }}
        </For>
      </div>

      <For each={IMPACTS}>
        {(impact) => {
          const issues = () =>
            ally.filteredIssues().filter((issue) => issue.impact === impact)

          const shouldRender = () => {
            if (ally.impactKey() !== 'all') {
              return ally.impactKey() === impact
            }
            return issues().length > 0
          }

          return (
            <Show when={shouldRender()}>
              <div class={styles().section} data-tsd-surface data-tsd-separator>
                <h3 class={styles().sectionTitle(impact)}>
                  {SEVERITY_LABELS[impact]} ({issues().length})
                </h3>

                <For each={issues()}>
                  {(issue) => (
                    <A11yIssueCard
                      issue={issue}
                      impact={impact}
                      selected={ally.selectedIssueId() === issue.id}
                      onSelect={() => handleIssueClick(issue.id)}
                      onDisableRule={() =>
                        ally.setConfig((config) => {
                          config.disabledRules.push(issue.ruleId)
                        })
                      }
                    />
                  )}
                </For>
              </div>
            </Show>
          )
        }}
      </For>
    </div>
  )
}
