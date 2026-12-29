/**
 * Custom accessibility rules for issues not covered by axe-core.
 *
 * These rules detect common accessibility anti-patterns like:
 * - Click handlers on non-interactive elements
 * - Mouse-only event handlers without keyboard equivalents
 * - Static elements with interactive handlers
 */

import { meetsThreshold } from './ally-audit.utils'
import type {
  A11yIssue,
  CustomRulesConfig,
  SeverityThreshold,
} from '../types/types'

/**
 * The tags of elements that count as interactive unless they are disabled.
 */
const INTERACTIVE_ELEMENTS = new Set([
  'a',
  'button',
  'input',
  'select',
  'textarea',
  'details',
  'summary',
  'audio',
  'video',
])

/**
 * The tags of elements that count as interactive if they have an `href`. `a` is also in
 * `INTERACTIVE_ELEMENTS`, so it counts without one.
 */
const INTERACTIVE_WITH_HREF = new Set(['a', 'area'])

/**
 * The ARIA roles that mark an element as interactive.
 */
const INTERACTIVE_ROLES = new Set([
  'button',
  'checkbox',
  'combobox',
  'gridcell',
  'link',
  'listbox',
  'menu',
  'menubar',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'progressbar',
  'radio',
  'scrollbar',
  'searchbox',
  'slider',
  'spinbutton',
  'switch',
  'tab',
  'tabpanel',
  'textbox',
  'tree',
  'treeitem',
])

/**
 * The mouse event attributes that need a keyboard equivalent.
 */
const MOUSE_ONLY_EVENTS = [
  'onclick',
  'ondblclick',
  'onmousedown',
  'onmouseup',
  'onmouseover',
  'onmouseout',
  'onmouseenter',
  'onmouseleave',
]

/**
 * The attributes that count as a keyboard equivalent.
 */
const KEYBOARD_EVENTS = ['onkeydown', 'onkeyup', 'onkeypress']

/**
 * The devtools and highlight tooltips, which the custom rules always skip.
 */
const DEVTOOLS_SELECTORS = [
  '[data-testid="tanstack_devtools"]',
  '[data-devtools]',
  '[data-devtools-panel]',
  '[data-a11y-overlay]',
]

/**
 * Common root container element IDs used by frameworks.
 * React attaches event delegation to these elements, which would
 * cause false positives for click handler detection.
 */
const ROOT_CONTAINER_IDS = new Set([
  'root',
  'app',
  '__next', // Next.js
  '__nuxt', // Nuxt
  '__gatsby', // Gatsby
  'app-root', // Angular
  'svelte', // SvelteKit
  'q-app', // Qwik
])

/**
 * Checks whether an element is a root container (framework app mount point). These elements often
 * have React internals attached for event delegation but don't actually have user-defined click
 * handlers.
 * @param element - The element to check.
 * @returns `true` if the element has a common root ID, or is a `div`, `main` or `section` directly
 * in the body whose React props have children but no `onClick`.
 */
function isRootContainer(element: Element): boolean {
  // Check by ID
  if (element.id && ROOT_CONTAINER_IDS.has(element.id)) {
    return true
  }

  // Check if direct child of body (common for app containers)
  if (element.parentElement === document.body) {
    // Only consider it a root if it has no meaningful content attributes
    // that would indicate it's an interactive element
    const tagName = element.tagName.toLowerCase()
    if (tagName === 'div' || tagName === 'main' || tagName === 'section') {
      // Check if this looks like an app container (wraps most of the page)
      // by checking if it has React fiber but no explicit onClick in props
      const keys = Object.keys(element)
      for (const key of keys) {
        if (key.startsWith('__reactProps$')) {
          const props = (element as unknown as Record<string, unknown>)[key]
          if (props && typeof props === 'object') {
            const propsObj = props as Record<string, unknown>
            // If it has children but no onClick, it's likely a container
            if ('children' in propsObj && !('onClick' in propsObj)) {
              return true
            }
          }
        }
      }
    }
  }

  return false
}

/**
 * Checks whether an element is part of the devtools or a highlight tooltip.
 * @param element - The element to check.
 * @returns `true` if the element or one of its ancestors belongs to them.
 */
function isInsideDevtools(element: Element): boolean {
  for (const selector of DEVTOOLS_SELECTORS) {
    if (element.closest(selector)) {
      return true
    }
  }
  return false
}

/**
 * Checks whether the tag of an element makes it interactive, without looking at its role.
 * @param element - The element to check.
 * @returns `true` if the element is interactive, `false` if it is not or has the `disabled`
 * attribute.
 */
function isInteractiveElement(element: Element): boolean {
  const tagName = element.tagName.toLowerCase()

  // Check if it's an inherently interactive element
  if (INTERACTIVE_ELEMENTS.has(tagName)) {
    // Disabled elements are not interactive
    return !element.hasAttribute('disabled')
  }

  // Check if it's an element that becomes interactive with href
  return INTERACTIVE_WITH_HREF.has(tagName) && element.hasAttribute('href')
}

/**
 * Checks whether an element has an interactive ARIA role.
 * @param element - The element to check.
 * @returns `true` if its `role` is exactly one of the interactive roles.
 */
function hasInteractiveRole(element: Element): boolean {
  const role = element.getAttribute('role')
  return role !== null && INTERACTIVE_ROLES.has(role)
}

/**
 * Checks whether an element can be reached with the Tab key because of its `tabindex`.
 * @param element - The element to check.
 * @returns `true` if the `tabindex` is zero or more, `false` if it is negative, invalid or missing.
 */
function isFocusable(element: Element): boolean {
  const tabindex = element.getAttribute('tabindex')
  if (tabindex === null) {
    return false
  }
  const tabindexValue = parseInt(tabindex, 10)
  return !isNaN(tabindexValue) && tabindexValue >= 0
}

/**
 * Checks whether an element handles clicks, through the `onclick` attribute or property, or the
 * React props for click, mouse down and mouse up. Listeners added with `addEventListener` cannot be
 * detected.
 * @param element - The element to check.
 * @returns `true` if a handler is found.
 */
function hasClickHandler(element: Element): boolean {
  // Check for onclick attribute
  if (element.hasAttribute('onclick')) {
    return true
  }

  // Check for event listener via property (common in React/frameworks)
  // Note: We can't detect addEventListener calls, but we can check common patterns
  const htmlElement = element as HTMLElement

  // Check if onclick property is set
  if (typeof htmlElement.onclick === 'function') {
    return true
  }

  // Check for React synthetic events (data attributes often indicate handlers)
  // React 17+ uses __reactFiber$ and __reactProps$ prefixed properties
  const keys = Object.keys(element)
  for (const key of keys) {
    if (
      key.startsWith('__reactProps$') ||
      key.startsWith('__reactFiber$') ||
      key.startsWith('__reactEventHandlers$')
    ) {
      // Element has React internals, likely has event handlers
      // We can't easily inspect these, so we'll check for common patterns
      const props = (element as unknown as Record<string, unknown>)[key]
      if (props && typeof props === 'object') {
        const propsObj = props as Record<string, unknown>
        if (
          typeof propsObj.onClick === 'function' ||
          typeof propsObj.onMouseDown === 'function' ||
          typeof propsObj.onMouseUp === 'function'
        ) {
          return true
        }
      }
    }
  }

  return false
}

/**
 * Checks whether an element handles key events, through attributes, properties or React props.
 * Listeners added with `addEventListener` cannot be detected.
 * @param element - The element to check.
 * @returns `true` if a handler is found.
 */
function hasKeyboardHandler(element: Element): boolean {
  // Check for keyboard event attributes
  for (const event of KEYBOARD_EVENTS) {
    if (element.hasAttribute(event)) {
      return true
    }
  }

  const htmlElement = element as HTMLElement
  if (
    typeof htmlElement.onkeydown === 'function' ||
    typeof htmlElement.onkeyup === 'function' ||
    typeof htmlElement.onkeypress === 'function'
  ) {
    return true
  }

  // Check React props for keyboard handlers
  const keys = Object.keys(element)
  for (const key of keys) {
    if (key.startsWith('__reactProps$')) {
      const props = (element as unknown as Record<string, unknown>)[key]
      if (props && typeof props === 'object') {
        const propsObj = props as Record<string, unknown>
        if (
          typeof propsObj.onKeyDown === 'function' ||
          typeof propsObj.onKeyUp === 'function' ||
          typeof propsObj.onKeyPress === 'function'
        ) {
          return true
        }
      }
    }
  }

  return false
}

/**
 * The prefixes of the classes that highlighting adds to elements. They are left out of selectors.
 */
const EXCLUDED_CLASS_PREFIXES = ['tsd-a11y-']

/**
 * Removes the classes added by highlighting from a class list.
 * @param classList - The classes of an element. The list is not changed.
 * @returns The names of the remaining classes.
 */
function filterClasses(classList: DOMTokenList): Array<string> {
  return Array.from(classList).filter(
    (cls) => !EXCLUDED_CLASS_PREFIXES.some((prefix) => cls.startsWith(prefix)),
  )
}

/**
 * Escapes a string for use as a CSS identifier, following CSSOM 2.1 `CSS.escape`.
 * Delegates to `globalThis.CSS.escape` when available, and falls back to the spec
 * algorithm when `CSS.escape` is missing (for example in jsdom).
 * @param value - The raw ID or class name to escape.
 * @returns The escaped CSS identifier.
 */
function escapeCssIdentifier(value: string): string {
  const css = (
    globalThis as { CSS?: { escape?: (ident: string) => string } | null }
  ).CSS
  if (typeof css?.escape === 'function') {
    return css.escape(value)
  }

  const length = value.length
  let result = ''
  const firstCodeUnit = value.charCodeAt(0)

  for (let index = 0; index < length; index++) {
    const codeUnit = value.charCodeAt(index)

    if (codeUnit === 0x0000) {
      result += '\uFFFD'
      continue
    }

    if (
      (codeUnit >= 0x0001 && codeUnit <= 0x001f) ||
      codeUnit === 0x007f ||
      (index === 0 && codeUnit >= 0x0030 && codeUnit <= 0x0039) ||
      (index === 1 &&
        codeUnit >= 0x0030 &&
        codeUnit <= 0x0039 &&
        firstCodeUnit === 0x002d)
    ) {
      result += `\\${codeUnit.toString(16)} `
      continue
    }

    if (index === 0 && length === 1 && codeUnit === 0x002d) {
      result += `\\${value.charAt(index)}`
      continue
    }

    if (
      codeUnit >= 0x0080 ||
      codeUnit === 0x002d ||
      codeUnit === 0x005f ||
      (codeUnit >= 0x0030 && codeUnit <= 0x0039) ||
      (codeUnit >= 0x0041 && codeUnit <= 0x005a) ||
      (codeUnit >= 0x0061 && codeUnit <= 0x007a)
    ) {
      result += value.charAt(index)
      continue
    }

    result += `\\${value.charAt(index)}`
  }

  return result
}

/**
 * Builds a CSS selector for an element from its ID, or from its path below the closest ancestor
 * with an ID or below the body. It can match other elements too, and IDs and class names are
 * escaped for CSS selectors.
 * @param element - The element that the selector should match.
 * @returns The path, or `#` and the escaped ID if the element has one.
 */
function getSelector(element: Element): string {
  // Try to build a unique selector
  if (element.id) {
    return `#${escapeCssIdentifier(element.id)}`
  }

  const tagName = element.tagName.toLowerCase()
  // Filter out devtools overlay classes (tsd-a11y-highlight, etc.)
  const classes = filterClasses(element.classList)
    .map(escapeCssIdentifier)
    .join('.')
  const classSelector = classes ? `.${classes}` : ''

  // Build path from parent
  const parent = element.parentElement
  if (parent && parent !== document.body) {
    const parentSelector = getSelector(parent)
    const siblings = Array.from(parent.children).filter(
      (el) => el.tagName === element.tagName,
    )
    if (siblings.length > 1) {
      const index = siblings.indexOf(element) + 1
      return `${parentSelector} > ${tagName}${classSelector}:nth-of-type(${index})`
    }
    return `${parentSelector} > ${tagName}${classSelector}`
  }

  return `${tagName}${classSelector}`
}

/**
 * Finds elements that have a click handler but are not:
 * - Interactive HTML elements (button, a, input, etc.)
 * - Elements with interactive ARIA roles
 * - Elements with a keyboard handler
 *
 * With a `tabindex` of zero or more, the issue is `moderate` instead of `serious`.
 * @param context - The document or element to search. The element itself is not checked.
 * @param threshold - The severity used to set `meetsThreshold` on each issue.
 * @returns The issues of the `click-handler-on-non-interactive` rule.
 */
function checkClickHandlerOnNonInteractive(
  context: Document | Element = document,
  threshold: SeverityThreshold = 'serious',
): Array<A11yIssue> {
  const issues: Array<A11yIssue> = []
  const timestamp = Date.now()

  // Query all elements and check for click handlers
  const allElements = context.querySelectorAll('*')

  for (const element of allElements) {
    // Skip devtools elements
    if (isInsideDevtools(element)) {
      continue
    }

    // Skip root container elements (e.g., #root, #app)
    // These often have React event delegation attached but no actual click handlers
    if (isRootContainer(element)) {
      continue
    }

    // Skip if element is interactive
    if (isInteractiveElement(element) || hasInteractiveRole(element)) {
      continue
    }

    // Check if element has click handler
    if (!hasClickHandler(element)) {
      continue
    }

    // Element has click handler but is not interactive
    // Check if it at least has keyboard access
    const hasFocus = isFocusable(element)
    const hasKeyboard = hasKeyboardHandler(element)

    if (!hasFocus && !hasKeyboard) {
      // Critical: No keyboard access at all
      const selector = getSelector(element)
      issues.push({
        id: `click-handler-no-keyboard-${timestamp}-${issues.length}`,
        ruleId: 'click-handler-on-non-interactive',
        impact: 'serious',
        message:
          'Element has a click handler but is not keyboard accessible. Add tabindex="0" and keyboard event handlers, or use an interactive element like <button>.',
        help: 'Interactive elements must be keyboard accessible',
        helpUrl:
          'https://www.w3.org/WAI/WCAG21/Understanding/keyboard-accessible',
        wcagTags: ['wcag211', 'wcag21a'],
        nodes: [
          {
            selector,
            html: element.outerHTML.slice(0, 200),
          },
        ],
        meetsThreshold: meetsThreshold('serious', threshold),
        timestamp,
      })
    } else if (hasFocus && !hasKeyboard) {
      // Moderate: Has tabindex but no keyboard handler
      const selector = getSelector(element)
      issues.push({
        id: `click-handler-no-keyboard-handler-${timestamp}-${issues.length}`,
        ruleId: 'click-handler-on-non-interactive',
        impact: 'moderate',
        message:
          'Element has a click handler and tabindex but no keyboard event handler. Add onKeyDown/onKeyPress to handle Enter/Space keys.',
        help: 'Interactive elements should respond to keyboard events',
        helpUrl:
          'https://www.w3.org/WAI/WCAG21/Understanding/keyboard-accessible',
        wcagTags: ['wcag211', 'wcag21a'],
        nodes: [
          {
            selector,
            html: element.outerHTML.slice(0, 200),
          },
        ],
        meetsThreshold: meetsThreshold('moderate', threshold),
        timestamp,
      })
    }
  }

  return issues
}

/**
 * Finds elements with mouse event attributes (`onmouseover`, `onmousedown`, etc.) that have no
 * keyboard handler and no `tabindex` of zero or more. Handlers set as properties or by React are
 * not found.
 * @param context - The document or element to search. The element itself is not checked.
 * @param threshold - The severity used to set `meetsThreshold` on each issue.
 * @returns The issues of the `mouse-only-event-handlers` rule, all `serious`.
 */
function checkMouseOnlyEvents(
  context: Document | Element = document,
  threshold: SeverityThreshold = 'serious',
): Array<A11yIssue> {
  const issues: Array<A11yIssue> = []
  const timestamp = Date.now()
  // default threshold will be provided by runCustomRules
  // We'll accept threshold by adding a parameter in the function signature

  // Build selector for elements with mouse events
  const mouseEventSelectors = MOUSE_ONLY_EVENTS.map(
    (event) => `[${event}]`,
  ).join(', ')

  const elements = context.querySelectorAll(mouseEventSelectors)

  for (const element of elements) {
    // Skip devtools elements
    if (isInsideDevtools(element)) {
      continue
    }

    // Skip interactive elements (they handle keyboard by default)
    if (isInteractiveElement(element)) {
      continue
    }

    // Check if element has keyboard handlers
    if (hasKeyboardHandler(element) || isFocusable(element)) {
      continue
    }

    const mouseEvents: Array<string> = []
    for (const event of MOUSE_ONLY_EVENTS) {
      if (element.hasAttribute(event)) {
        mouseEvents.push(event)
      }
    }

    const selector = getSelector(element)
    issues.push({
      id: `mouse-only-events-${timestamp}-${issues.length}`,
      ruleId: 'mouse-only-event-handlers',
      impact: 'serious',
      message: `Element has mouse-only event handlers (${mouseEvents.join(', ')}) without keyboard equivalents. Ensure functionality is available via keyboard.`,
      help: 'All functionality must be operable through keyboard',
      helpUrl: 'https://www.w3.org/WAI/WCAG21/Understanding/keyboard',
      wcagTags: ['wcag211', 'wcag21a'],
      nodes: [
        {
          selector,
          html: element.outerHTML.slice(0, 200),
        },
      ],
      meetsThreshold: meetsThreshold('serious', threshold),
      timestamp,
    })
  }

  return issues
}

/**
 * Finds elements like `<div>` or `<span>` that have an interactive role but lack keyboard support:
 * no `tabindex` of zero or more is `serious`, and a click handler without a keyboard handler on a
 * button, link, menu item or option is `moderate`. An element can have both issues.
 * @param context - The document or element to search. The element itself is not checked.
 * @param threshold - The severity used to set `meetsThreshold` on each issue.
 * @returns The issues of the `static-element-interaction` rule.
 */
function checkStaticElementInteraction(
  context: Document | Element = document,
  threshold: SeverityThreshold = 'serious',
): Array<A11yIssue> {
  const issues: Array<A11yIssue> = []
  const timestamp = Date.now()

  // Query elements with interactive roles
  const roleSelectors = Array.from(INTERACTIVE_ROLES)
    .map((role) => `[role="${role}"]`)
    .join(', ')

  const elements = context.querySelectorAll(roleSelectors)

  for (const element of elements) {
    // Skip devtools elements
    if (isInsideDevtools(element)) {
      continue
    }

    // Skip inherently interactive elements
    if (isInteractiveElement(element)) {
      continue
    }

    const role = element.getAttribute('role')
    const hasFocus = isFocusable(element)
    const hasKeyboard = hasKeyboardHandler(element)

    // Check for missing tabindex
    if (!hasFocus) {
      const selector = getSelector(element)
      issues.push({
        id: `static-element-no-tabindex-${timestamp}-${issues.length}`,
        ruleId: 'static-element-interaction',
        impact: 'serious',
        message: `Element with role="${role}" is not focusable. Add tabindex="0" to make it keyboard accessible.`,
        help: 'Elements with interactive roles must be focusable',
        helpUrl:
          'https://www.w3.org/WAI/WCAG21/Techniques/aria/ARIA4#description',
        wcagTags: ['wcag211', 'wcag21a', 'wcag412'],
        nodes: [
          {
            selector,
            html: element.outerHTML.slice(0, 200),
          },
        ],
        meetsThreshold: meetsThreshold('serious', threshold),
        timestamp,
      })
    }

    // Check for missing keyboard handlers (for button-like roles)
    const requiresKeyboardActivation = ['button', 'link', 'menuitem', 'option']
    if (
      role &&
      requiresKeyboardActivation.includes(role) &&
      !hasKeyboard &&
      hasClickHandler(element)
    ) {
      const selector = getSelector(element)
      issues.push({
        id: `static-element-no-keyboard-${timestamp}-${issues.length}`,
        ruleId: 'static-element-interaction',
        impact: 'moderate',
        message: `Element with role="${role}" has click handler but no keyboard handler. Add onKeyDown to handle Enter/Space.`,
        help: 'Elements with button-like roles should respond to Enter and Space keys',
        helpUrl:
          'https://www.w3.org/WAI/WCAG21/Techniques/aria/ARIA4#description',
        wcagTags: ['wcag211', 'wcag21a'],
        nodes: [
          {
            selector,
            html: element.outerHTML.slice(0, 200),
          },
        ],
        meetsThreshold: meetsThreshold('moderate', threshold),
        timestamp,
      })
    }
  }

  return issues
}

/**
 * Runs the custom rules that are not turned off.
 * @param context - The document or element to search. The element itself is not checked.
 * @param config - The rules to turn off. Those not set here run.
 * @param threshold - The severity used to set `meetsThreshold` on each issue. No issue is left out.
 * @returns The issues, grouped by rule. An element can appear under several rules.
 */
export function runCustomRules(
  context: Document | Element = document,
  config: CustomRulesConfig = {},
  threshold: SeverityThreshold = 'serious',
): Array<A11yIssue> {
  const {
    clickHandlerOnNonInteractive = true,
    mouseOnlyEventHandlers = true,
    staticElementInteraction = true,
  } = config

  const issues: Array<A11yIssue> = []

  if (clickHandlerOnNonInteractive) {
    issues.push(...checkClickHandlerOnNonInteractive(context, threshold))
  }

  if (mouseOnlyEventHandlers) {
    issues.push(...checkMouseOnlyEvents(context, threshold))
  }

  if (staticElementInteraction) {
    issues.push(...checkStaticElementInteraction(context, threshold))
  }

  return issues
}

/**
 * Returns the custom rules in the form used for axe-core rules, for the rule list in the settings.
 * @returns The ID, description and tags of each custom rule.
 */
export function getCustomRules(): Array<{
  id: string
  description: string
  tags: Array<string>
}> {
  return [
    {
      id: 'click-handler-on-non-interactive',
      description:
        'Ensures click handlers are only on keyboard-accessible elements',
      tags: ['custom', 'cat.keyboard', 'wcag21a', 'wcag211'],
    },
    {
      id: 'mouse-only-event-handlers',
      description: 'Ensures mouse event handlers have keyboard equivalents',
      tags: ['custom', 'cat.keyboard', 'wcag21a', 'wcag211'],
    },
    {
      id: 'static-element-interaction',
      description:
        'Ensures elements with interactive roles are properly keyboard accessible',
      tags: ['custom', 'cat.keyboard', 'cat.aria', 'wcag21a', 'wcag211'],
    },
  ]
}
