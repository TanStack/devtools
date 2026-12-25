import { render } from '@solidjs/web'
import axe from 'axe-core'
import { createComponent, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Devtools from '../src/core/components'
import { getAvailableRules } from '../src/core/utils/ally-audit.utils'
import { saveConfig } from '../src/core/utils/config.utils'

const SUCCESS = 'No accessibility issues found!'
const FAILURE = 'Audit failed'
const NO_RULES = 'No rules were checked'

describe('audit outcome in the panel', () => {
  let host: HTMLElement
  let dispose: () => void

  const mountPanel = () => {
    dispose = render(
      () => createComponent(Devtools, { theme: 'dark', devtoolsOpen: true }),
      host,
    )
    flush()
  }

  const button = (text: string) =>
    [...host.querySelectorAll('button')].find(
      (element) => element.textContent === text,
    )

  const runAuditUntil = async (text: string) => {
    button('Run Audit')!.click()
    flush()
    expect(button('Scanning...')).toBeDisabled()
    await vi.waitFor(() => {
      flush()
      expect(button('Run Audit')).toBeEnabled()
    })
    expect(host).toHaveTextContent(text)
  }

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    host = document.body.appendChild(document.createElement('div'))
    host.dataset.testid = 'tanstack_devtools'
  })

  afterEach(() => {
    dispose()
    vi.restoreAllMocks()
    document.body.replaceChildren()
    localStorage.clear()
  })

  it('should show why the audit failed instead of the success message', async () => {
    vi.spyOn(axe, 'run').mockRejectedValueOnce(
      new Error('Axe is already running.'),
    )
    mountPanel()
    await runAuditUntil(FAILURE)

    expect(host.querySelector('[role="alert"]')).toHaveTextContent(
      'Axe is already running.',
    )
    expect(host).toHaveTextContent('Click "Run Audit" to try again')
    expect(host).not.toHaveTextContent(SUCCESS)
    expect(host).not.toHaveTextContent('0 issues')
    expect(button('Export JSON')).toBeUndefined()
    expect(button('Export CSV')).toBeUndefined()
  })

  it('should show the failure even if the error has no message', async () => {
    vi.spyOn(axe, 'run').mockRejectedValueOnce('')
    mountPanel()
    await runAuditUntil(FAILURE)

    expect(host).not.toHaveTextContent(SUCCESS)
  })

  it('should replace the failure when the next audit succeeds', async () => {
    vi.spyOn(axe, 'run').mockRejectedValueOnce(new Error('Failed once'))
    // Only the custom rules are left, and the page has nothing they report.
    saveConfig({ disabledRules: axe.getRules().map(({ ruleId }) => ruleId) })
    mountPanel()
    await runAuditUntil(FAILURE)
    await runAuditUntil(SUCCESS)

    expect(host).not.toHaveTextContent(FAILURE)
    expect(host).not.toHaveTextContent('Failed once')
    expect(host).toHaveTextContent('0 issues')
  })

  it('should remove the issues and overlays of the previous audit when the next one fails', async () => {
    const image = document.body.appendChild(document.createElement('img'))
    image.src = 'data:,'
    mountPanel()
    await runAuditUntil('image-alt')
    expect(image).toHaveClass('tsd-a11y-highlight')

    vi.spyOn(axe, 'run').mockRejectedValueOnce(new Error('Failed later'))
    await runAuditUntil(FAILURE)

    expect(host).not.toHaveTextContent('image-alt')
    expect(button('Export JSON')).toBeUndefined()
    expect(document.querySelector('.tsd-a11y-highlight')).toBeNull()
    expect(document.querySelector('.tsd-a11y-tooltip')).toBeNull()
  })

  it('should not report success when every rule is disabled', async () => {
    saveConfig({ disabledRules: getAvailableRules().map(({ id }) => id) })
    mountPanel()
    await runAuditUntil(NO_RULES)

    expect(host).not.toHaveTextContent(SUCCESS)
    expect(host).not.toHaveTextContent('0 issues')

    // The result is from before the rules were enabled, so it stays.
    button('Settings')!.click()
    flush()
    button('Enable All')!.click()
    flush()
    expect(host).toHaveTextContent(NO_RULES)
    expect(host).not.toHaveTextContent(SUCCESS)
  })
})
