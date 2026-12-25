import axe from 'axe-core'
import {
  getCustomRules as getCustomRulesInternal,
  runCustomRules,
} from './custom-audit.utils.js'
import { SEVERITY_ORDER } from './ui.utils.js'
// types
import type { AxeResults, RuleObject, RunOptions } from 'axe-core'
import type {
  A11yAuditOptions,
  A11yAuditResult,
  A11yIssue,
  A11yNode,
  A11ySummary,
  CustomRulesConfig,
  RuleSetPreset,
  SeverityThreshold,
} from '../types/types.js'

/**
 * The rank of each severity, used to compare them. A higher number is more severe.
 */
const IMPACT_SEVERITY: Record<SeverityThreshold, number> = {
  critical: 4,
  serious: 3,
  moderate: 2,
  minor: 1,
}

/**
 * The axe-core options of each preset. `all` sets none, so axe-core runs its default rules.
 */
const RULE_SET_CONFIGS: Record<RuleSetPreset, Partial<RunOptions>> = {
  wcag2a: {
    runOnly: {
      type: 'tag',
      values: ['wcag2a'],
    },
  },
  wcag2aa: {
    runOnly: {
      type: 'tag',
      values: ['wcag2a', 'wcag2aa'],
    },
  },
  wcag21aa: {
    runOnly: {
      type: 'tag',
      values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
    },
  },
  wcag22aa: {
    runOnly: {
      type: 'tag',
      values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
    },
  },
  section508: {
    runOnly: {
      type: 'tag',
      values: ['section508'],
    },
  },
  'best-practice': {
    runOnly: {
      type: 'tag',
      values: ['best-practice'],
    },
  },
  all: {
    // Run all rules
  },
}

/**
 * Checks whether an impact is at or above a threshold.
 * @param impact - The impact given by axe-core, which can be missing.
 * @param threshold - The lowest severity that counts.
 * @returns `true` if the impact is at least as severe as the threshold, `false` if it is lower or
 * missing.
 */
export function meetsThreshold(
  impact: SeverityThreshold | null | undefined,
  threshold: SeverityThreshold,
): boolean {
  if (!impact) return false
  return IMPACT_SEVERITY[impact] >= IMPACT_SEVERITY[threshold]
}

/**
 * Converts the violations found by axe-core to issues, one for each affected element.
 * @param results - The results of the axe-core run.
 * @param threshold - The severity used to set `meetsThreshold` on each issue. No issue is left out.
 * @returns The issues, in the order of the violations.
 */
function convertToIssues(
  results: AxeResults,
  threshold: SeverityThreshold,
): Array<A11yIssue> {
  const issues: Array<A11yIssue> = []

  for (const violation of results.violations) {
    const impact = violation.impact as SeverityThreshold | undefined

    for (let i = 0; i < violation.nodes.length; i++) {
      const node = violation.nodes[i]!
      const selector = node.target.join(', ')

      const a11yNode: A11yNode = {
        selector,
        html: node.html,
        xpath: node.xpath?.join(' > '),
        failureSummary: node.failureSummary,
      }

      issues.push({
        id: `${violation.id}-${i}-${Date.now()}`,
        ruleId: violation.id,
        impact: impact || 'minor',
        message: node.failureSummary || violation.description,
        help: violation.help,
        helpUrl: violation.helpUrl,
        wcagTags: violation.tags.filter(
          (tag) => tag.startsWith('wcag') || tag.startsWith('section508'),
        ),
        nodes: [a11yNode],
        meetsThreshold: meetsThreshold(impact, threshold),
        timestamp: Date.now(),
      })
    }
  }

  return issues
}

/**
 * Counts the issues by severity. The axe-core results alone are not enough, because the custom
 * rules add issues too.
 * @param axeResults - The axe-core results, read for the passed and incomplete rules.
 * @param issues - The issues of axe-core and the custom rules.
 * @returns The counts of the audit.
 */
function createSummary(
  axeResults: AxeResults,
  issues: Array<A11yIssue>,
): A11ySummary {
  const summary: A11ySummary = {
    total: issues.length,
    critical: 0,
    serious: 0,
    moderate: 0,
    minor: 0,
    passes: axeResults.passes.length,
    incomplete: axeResults.incomplete.length,
  }

  for (const issue of issues) {
    const impact = issue.impact
    if (impact === 'critical') summary.critical++
    else if (impact === 'serious') summary.serious++
    else if (impact === 'moderate') summary.moderate++
    else {
      summary.minor++
    }
  }

  return summary
}

/**
 * Returns the text that names the audited part of the page in the result.
 * @param context - The document, element or selector that is audited.
 * @returns The selector itself, `document`, or the tag name of the element with its ID.
 */
function getContextDescription(context: Document | Element | string): string {
  if (typeof context === 'string') {
    return context
  }
  if (context instanceof Document) {
    return 'document'
  }
  if (context instanceof Element) {
    return context.tagName.toLowerCase() + (context.id ? `#${context.id}` : '')
  }
  return 'unknown'
}

/**
 * The devtools and highlight tooltips, which axe-core always skips.
 */
const DEFAULT_EXCLUDE_SELECTORS = [
  // TanStack Devtools root container
  '[data-testid="tanstack_devtools"]',
  // A11y overlay elements
  '[data-a11y-overlay]',
  // Common devtools patterns
  '[data-devtools]',
  '[data-devtools-panel]',
]

/**
 * Audits the page with axe-core and the custom rules. If the audit fails, the error is logged and
 * the result has its message in `error` and no issues.
 * @param options - What to audit, and with which rules.
 * @returns The issues of both, including those below the threshold, with their counts.
 */
export async function runAudit(
  options: A11yAuditOptions = {},
): Promise<A11yAuditResult> {
  const {
    threshold = 'serious',
    context = document,
    ruleSet = 'wcag21aa',
    enabledRules,
    disabledRules,
    exclude = [],
    customRules = {},
  } = options

  // Merge user exclusions with default devtools exclusions
  const allExclusions = [...DEFAULT_EXCLUDE_SELECTORS, ...exclude]

  const startTime = performance.now()
  const contextDescription = getContextDescription(context)

  try {
    // Build axe-core options
    const axeOptions: RunOptions = {
      resultTypes: ['violations', 'passes', 'incomplete'],
      ...RULE_SET_CONFIGS[ruleSet],
    }

    // axe-core throws on rule IDs it does not know, such as those of the custom rules
    const customRuleIds = new Set(getCustomRulesInternal().map(({ id }) => id))
    const enabledAxeRules = enabledRules?.filter((id) => !customRuleIds.has(id))

    // Handle specific rule configurations
    if (enabledAxeRules && enabledAxeRules.length > 0) {
      axeOptions.runOnly = {
        type: 'rule',
        values: enabledAxeRules,
      }
    }

    // axe-core also throws on an empty `runOnly`, so if only custom rules are enabled, every
    // axe-core rule is disabled instead
    const onlyCustomRules = !!enabledRules?.length && !enabledAxeRules?.length

    // Build rules configuration for disabled rules
    const rules: RuleObject = {}
    for (const { ruleId } of axe.getRules()) {
      if (onlyCustomRules || disabledRules?.includes(ruleId)) {
        rules[ruleId] = { enabled: false }
      }
    }
    axeOptions.rules = rules

    // Determine the context to audit
    let auditContext: axe.ElementContext = context

    // Add exclusions if specified (always include devtools exclusions)
    if (allExclusions.length > 0) {
      auditContext = {
        include: [auditContext],
        exclude: allExclusions.map((sel) => [sel]),
      } as axe.ElementContext
    }

    // Run the axe-core audit
    const results = await axe.run(auditContext, axeOptions)

    // Convert axe-core results to our format
    const axeIssues = convertToIssues(results, threshold)

    // Run custom rules (if not all disabled)
    const customRulesConfig: CustomRulesConfig = {
      clickHandlerOnNonInteractive:
        customRules.clickHandlerOnNonInteractive !== false &&
        !disabledRules?.includes('click-handler-on-non-interactive'),
      mouseOnlyEventHandlers:
        customRules.mouseOnlyEventHandlers !== false &&
        !disabledRules?.includes('mouse-only-event-handlers'),
      staticElementInteraction:
        customRules.staticElementInteraction !== false &&
        !disabledRules?.includes('static-element-interaction'),
    }

    const contextElement =
      typeof context === 'string'
        ? document.querySelector(context) || document
        : context

    const customIssues = runCustomRules(
      contextElement,
      customRulesConfig,
      threshold,
    )

    // axe-core lists every rule it ran in one of these groups
    const noRulesRun =
      !results.violations.length &&
      !results.passes.length &&
      !results.incomplete.length &&
      !results.inapplicable.length &&
      !Object.values(customRulesConfig).includes(true)

    // Merge all issues
    const allIssues = [...axeIssues, ...customIssues]

    const duration = performance.now() - startTime

    // Create summary from combined issues
    const summary = createSummary(results, allIssues)

    return {
      issues: allIssues,
      summary,
      timestamp: Date.now(),
      url: typeof window !== 'undefined' ? window.location.href : '',
      context: contextDescription,
      duration,
      ...(noRulesRun && { noRulesRun }),
    }
  } catch (error) {
    const duration = performance.now() - startTime
    console.error('[A11y Audit] Error running axe-core:', error)

    return {
      issues: [],
      summary: {
        total: 0,
        critical: 0,
        serious: 0,
        moderate: 0,
        minor: 0,
        passes: 0,
        incomplete: 0,
      },
      timestamp: Date.now(),
      url: typeof window !== 'undefined' ? window.location.href : '',
      context: contextDescription,
      duration,
      error: (error instanceof Error && error.message) || String(error),
    }
  }
}

/**
 * Returns every axe-core rule and custom rule, whatever the rule set, for the rule list in the
 * settings.
 * @returns The ID, description and tags of each rule, with the custom rules last.
 */
export function getAvailableRules(): Array<{
  id: string
  description: string
  tags: Array<string>
}> {
  // Get axe-core rules
  const axeRules = axe.getRules().map((rule) => ({
    id: rule.ruleId,
    description: rule.description,
    tags: rule.tags,
  }))

  // Get custom rules
  const customRules = getCustomRulesInternal()

  return [...axeRules, ...customRules]
}

/**
 * The severities from most to least severe, in the order the panel shows them.
 */
export const IMPACTS = ['critical', 'serious', 'moderate', 'minor'] as const

/**
 * Removes the issues below a threshold. It compares the impact again instead of reading
 * `meetsThreshold`, so it also works after the threshold changed.
 * @param issues - The issues to filter. The array is not changed.
 * @param threshold - The lowest severity to keep.
 * @returns The issues at or above the threshold.
 */
export const filterIssuesAboveThreshold = (
  issues: A11yAuditResult['issues'],
  threshold: SeverityThreshold,
) =>
  issues.filter(
    (issue) => SEVERITY_ORDER[issue.impact] >= SEVERITY_ORDER[threshold],
  )
