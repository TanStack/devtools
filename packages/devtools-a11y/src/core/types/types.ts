/**
 * The impact of an issue, from most to least severe. As a threshold, it includes the levels above
 * it.
 */
export type SeverityThreshold = 'critical' | 'serious' | 'moderate' | 'minor'

/**
 * The axe-core rules to run, picked by their tags. Each WCAG preset includes the lower levels and
 * versions, and `all` runs every rule that axe-core runs by default. The custom rules run with
 * every preset.
 */
export type RuleSetPreset =
  | 'wcag2a'
  | 'wcag2aa'
  | 'wcag21aa'
  | 'wcag22aa'
  | 'section508'
  | 'best-practice'
  | 'all'

/**
 * The axe-core category tags that the settings filter the rule list by. `all` turns the filter off.
 */
export type RuleCategory =
  | 'all'
  | 'cat.aria'
  | 'cat.color'
  | 'cat.forms'
  | 'cat.keyboard'
  | 'cat.language'
  | 'cat.name-role-value'
  | 'cat.parsing'
  | 'cat.semantics'
  | 'cat.sensory-and-visual-cues'
  | 'cat.structure'
  | 'cat.tables'
  | 'cat.text-alternatives'
  | 'cat.time-and-media'

/**
 * An element affected by an accessibility issue.
 */
export interface A11yNode {
  /**
   * The CSS selector used to find the element on the page. If axe-core returns several, for an
   * element inside a frame for example, they are joined with commas.
   */
  selector: string
  /**
   * The HTML of the element. The custom rules cut it to 200 characters.
   */
  html: string
  /**
   * The XPath of the element. The audit does not ask axe-core for it, so it is not set.
   */
  xpath?: string
  /**
   * The explanation by axe-core of how to fix the element. Not set by the custom rules.
   */
  failureSummary?: string
}

/**
 * A rule broken by an element. A rule that several elements break gives one issue for each of them.
 */
export interface A11yIssue {
  /**
   * The ID of this issue. It includes the time of the audit, so the same problem gets another ID in
   * the next one.
   */
  id: string
  /**
   * The ID of the axe-core or custom rule.
   */
  ruleId: string
  /**
   * The severity of the issue. It is `minor` if axe-core gives none.
   */
  impact: SeverityThreshold
  /**
   * The text shown in the issue list. For axe-core rules it is the failure summary of the element,
   * or the description of the rule if there is none.
   */
  message: string
  /**
   * The short statement of what the rule requires.
   */
  help: string
  /**
   * The URL of the page behind the "Learn more" link.
   */
  helpUrl: string
  /**
   * The tags of the rule that start with `wcag` or `section508`.
   */
  wcagTags: Array<string>
  /**
   * The affected elements. The audit creates an issue for each element, so there is one entry.
   */
  nodes: Array<A11yNode>
  /**
   * Whether the impact is at or above the threshold the audit ran with. It is `false` if axe-core
   * gives no impact.
   */
  meetsThreshold: boolean
  /**
   * The time the issue was created, in milliseconds since the Unix epoch.
   */
  timestamp: number
}

/**
 * The counts of an audit. The issue counts include issues below the severity threshold.
 */
export interface A11ySummary {
  /**
   * The number of issues of any severity.
   */
  total: number
  /**
   * The number of issues with `critical` impact.
   */
  critical: number
  /**
   * The number of issues with `serious` impact.
   */
  serious: number
  /**
   * The number of issues with `moderate` impact.
   */
  moderate: number
  /**
   * The number of issues with `minor` impact, or with none given by axe-core.
   */
  minor: number
  /**
   * The number of axe-core rules that passed for at least one element. The custom rules are not
   * counted.
   */
  passes: number
  /**
   * The number of axe-core rules that could not be decided and need a manual check.
   */
  incomplete: number
}

/**
 * The result of an accessibility audit. A failed audit also gives a result, with `error` set and no
 * issues.
 */
export interface A11yAuditResult {
  /**
   * The issues found by axe-core, then those of the custom rules, including issues below the
   * threshold.
   */
  issues: Array<A11yIssue>
  /**
   * The number of issues by severity, and of passed and undecided rules.
   */
  summary: A11ySummary
  /**
   * The time the audit finished, in milliseconds since the Unix epoch.
   */
  timestamp: number
  /**
   * The URL of the audited page, or an empty string if there is no `window`.
   */
  url: string
  /**
   * What was audited: `document`, the selector, or the tag name and ID of the element.
   */
  context: string
  /**
   * The time the audit took, in milliseconds.
   */
  duration: number
  /**
   * The reason the audit failed. Not set if it finished.
   */
  error?: string
  /**
   * Set to `true` if the options left no rule to run, so the page was not checked.
   */
  noRulesRun?: boolean
}

/**
 * Turns the custom rules on or off.
 */
export interface CustomRulesConfig {
  /**
   * Set this to `false` to skip the `click-handler-on-non-interactive` rule.
   * @defaultValue true
   */
  clickHandlerOnNonInteractive?: boolean
  /**
   * Set this to `false` to skip the `mouse-only-event-handlers` rule.
   * @defaultValue true
   */
  mouseOnlyEventHandlers?: boolean
  /**
   * Set this to `false` to skip the `static-element-interaction` rule.
   * @defaultValue true
   */
  staticElementInteraction?: boolean
}

/**
 * Options for `runAudit`.
 */
export interface A11yAuditOptions {
  /**
   * The lowest severity for which an issue gets `meetsThreshold: true`. Issues below it are still
   * returned.
   * @defaultValue 'serious'
   */
  threshold?: SeverityThreshold
  /**
   * The document, element or CSS selector to audit. A selector that matches nothing makes the audit
   * fail.
   * @defaultValue document
   */
  context?: Document | Element | string
  /**
   * The preset that picks the axe-core rules to run.
   * @defaultValue 'wcag21aa'
   */
  ruleSet?: RuleSetPreset
  /**
   * The IDs of the only axe-core rules to run. If not empty, they replace `ruleSet`, and
   * `disabledRules` does not turn any of them off. The IDs of custom rules are ignored, because
   * those run unless they are turned off. An ID that no rule has makes the audit fail.
   */
  enabledRules?: Array<string>
  /**
   * The IDs of the axe-core and custom rules to skip. An ID that no rule has is ignored.
   */
  disabledRules?: Array<string>
  /**
   * CSS selectors of elements that axe-core skips, in addition to the devtools. The custom rules do
   * not use them.
   */
  exclude?: Array<string>
  /**
   * The custom rules to turn off. Those not set here run.
   */
  customRules?: CustomRulesConfig
}

/**
 * The settings of the panel, saved in `localStorage`.
 */
export interface A11yPluginOptions {
  /**
   * The lowest severity shown in the panel and highlighted on the page.
   * @defaultValue 'serious'
   */
  threshold?: SeverityThreshold

  /**
   * The preset that picks the axe-core rules of the next audit.
   * @defaultValue 'wcag21aa'
   */
  ruleSet?: RuleSetPreset

  /**
   * Set this to `false` to stop highlighting all issues on the page. A selected issue is still
   * highlighted.
   * @defaultValue true
   */
  showOverlays?: boolean

  /**
   * Set this to `false` to ignore the saved settings when `mergeConfig` builds the configuration.
   * `saveConfig` does not check it.
   * @defaultValue true
   */
  persistSettings?: boolean

  /**
   * The IDs of the axe-core and custom rules to skip in audits. Their issues in the current result
   * are hidden too. An ID that no rule has is ignored. None by default.
   */
  disabledRules?: Array<string>
}

/**
 * The file types an audit result can be downloaded as.
 */
export type ExportFormat = 'json' | 'csv'

/**
 * Options for `exportAuditResults`.
 */
export interface ExportOptions {
  /**
   * The file type to download, which also sets the file extension.
   */
  format: ExportFormat
  /**
   * Whether to include passed rules. The exports do not use it yet.
   */
  includePasses?: boolean
  /**
   * Whether to include undecided rules. The exports do not use it yet.
   */
  includeIncomplete?: boolean
  /**
   * The file name without the extension. By default it is `a11y-audit-` and the current time.
   */
  filename?: string
}
