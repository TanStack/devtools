import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAvailableRules, runAudit } from '../src/core/utils/ally-audit.utils'
import type { A11yAuditOptions } from '../src/core/types/types'

const CUSTOM_RULES = [
  'click-handler-on-non-interactive',
  'mouse-only-event-handlers',
  'static-element-interaction',
]
const AXE_RULES = ['button-name', 'image-alt']

describe('runAudit', () => {
  const consoleError = vi.spyOn(console, 'error')
  let container: HTMLElement

  const auditRuleIds = async (options: A11yAuditOptions) => {
    const { issues } = await runAudit({ context: container, ...options })
    // A failed audit only logs its error and looks like a page without issues.
    expect(consoleError).not.toHaveBeenCalledWith(
      '[A11y Audit] Error running axe-core:',
      expect.anything(),
    )
    return new Set(issues.map((issue) => issue.ruleId))
  }

  beforeEach(() => {
    consoleError.mockClear()
    container = document.createElement('main')
    container.innerHTML = `
      <img src="data:," />
      <button type="button"></button>
      <div onclick="void 0">Click</div>
      <div role="button">Press</div>
    `
    document.body.append(container)
  })

  afterEach(() => {
    container.remove()
  })

  it('should report the issues of axe-core and the custom rules', async () => {
    await expect(auditRuleIds({})).resolves.toStrictEqual(
      new Set([...AXE_RULES, ...CUSTOM_RULES]),
    )
  })

  describe('disabledRules', () => {
    it.each(CUSTOM_RULES)(
      "should only skip the custom rule '%s'",
      async (ruleId) => {
        await expect(
          auditRuleIds({ disabledRules: [ruleId] }),
        ).resolves.toStrictEqual(
          new Set([
            ...AXE_RULES,
            ...CUSTOM_RULES.filter((id) => id !== ruleId),
          ]),
        )
      },
    )

    it('should skip all custom rules and keep the axe-core rules', async () => {
      await expect(
        auditRuleIds({ disabledRules: CUSTOM_RULES }),
      ).resolves.toStrictEqual(new Set(AXE_RULES))
    })

    it('should skip a custom rule together with an axe-core rule', async () => {
      await expect(
        auditRuleIds({
          disabledRules: ['image-alt', 'mouse-only-event-handlers'],
        }),
      ).resolves.toStrictEqual(
        new Set([
          'button-name',
          'click-handler-on-non-interactive',
          'static-element-interaction',
        ]),
      )
    })

    it('should report nothing without failing when every rule is disabled', async () => {
      const disabledRules = getAvailableRules().map((rule) => rule.id)

      await expect(auditRuleIds({ disabledRules })).resolves.toStrictEqual(
        new Set(),
      )
    })

    it('should ignore an ID that no rule has', async () => {
      await expect(
        auditRuleIds({ disabledRules: ['removed-rule', 'image-alt'] }),
      ).resolves.toStrictEqual(new Set(['button-name', ...CUSTOM_RULES]))
    })
  })

  describe('enabledRules', () => {
    it('should run only the given axe-core rules next to the custom rules', async () => {
      await expect(
        auditRuleIds({
          enabledRules: ['image-alt', 'static-element-interaction'],
        }),
      ).resolves.toStrictEqual(new Set(['image-alt', ...CUSTOM_RULES]))
    })

    it('should run no axe-core rule when only custom rules are given', async () => {
      await expect(
        auditRuleIds({ enabledRules: ['static-element-interaction'] }),
      ).resolves.toStrictEqual(new Set(CUSTOM_RULES))
    })
  })
})
