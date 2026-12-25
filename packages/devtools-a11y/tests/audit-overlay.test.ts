import { render } from '@solidjs/web'
import { createComponent, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Devtools from '../src/core/components'
import { runAudit } from '../src/core/utils/ally-audit.utils'
import { clearHighlights } from '../src/core/utils/ui.utils'
import type { A11yAuditResult } from '../src/core/types/types'

vi.mock(
  import('../src/core/utils/ally-audit.utils'),
  async (importOriginal) => ({
    ...(await importOriginal()),
    runAudit: vi.fn<typeof runAudit>(),
  }),
)

const audit: A11yAuditResult = {
  issues: [
    {
      id: 'issue-1',
      ruleId: 'image-alt',
      impact: 'critical',
      message: 'Add alt text',
      help: 'Images need alt text',
      helpUrl: 'https://example.test/image-alt',
      wcagTags: [],
      nodes: [
        {
          selector: '#bad-image',
          html: '<img id="bad-image">',
          failureSummary: 'Missing alt',
        },
      ],
      meetsThreshold: true,
      timestamp: 1,
    },
  ],
  summary: {
    total: 1,
    critical: 1,
    serious: 0,
    moderate: 0,
    minor: 0,
    passes: 0,
    incomplete: 0,
  },
  timestamp: 1,
  url: 'http://localhost/',
  context: 'document',
  duration: 1,
}

const overlayCount = () => ({
  highlights: document.querySelectorAll('.tsd-a11y-highlight').length,
  tooltips: document.querySelectorAll('.tsd-a11y-tooltip').length,
})

describe('audit overlays', () => {
  afterEach(() => {
    clearHighlights()
    document.body.replaceChildren()
    vi.mocked(runAudit).mockReset()
  })

  it('should clear the page overlays before re-running an audit and draw them again when it finishes', async () => {
    const image = document.body.appendChild(document.createElement('img'))
    image.id = 'bad-image'
    const host = document.body.appendChild(document.createElement('div'))
    const dispose = render(
      () => createComponent(Devtools, { theme: 'dark', devtoolsOpen: true }),
      host,
    )
    flush()
    const runAuditButton = () =>
      [...host.querySelectorAll('button')].find(
        (button) =>
          button.textContent === 'Run Audit' ||
          button.textContent === 'Scanning...',
      )!

    vi.mocked(runAudit).mockResolvedValueOnce(audit)
    runAuditButton().click()
    await vi.waitFor(() =>
      expect(overlayCount()).toStrictEqual({ highlights: 1, tooltips: 1 }),
    )

    let overlaysWhenAuditStarts: ReturnType<typeof overlayCount> | undefined
    let finishAudit!: (result: A11yAuditResult) => void
    vi.mocked(runAudit).mockImplementationOnce(() => {
      overlaysWhenAuditStarts = overlayCount()
      return new Promise((resolve) => (finishAudit = resolve))
    })
    runAuditButton().click()
    flush()

    expect(runAudit).toHaveBeenCalledTimes(2)
    expect(overlaysWhenAuditStarts).toStrictEqual({
      highlights: 0,
      tooltips: 0,
    })
    expect(runAuditButton()).toHaveTextContent('Scanning...')
    expect(overlayCount()).toStrictEqual({ highlights: 0, tooltips: 0 })

    finishAudit(audit)
    await vi.waitFor(() =>
      expect(overlayCount()).toStrictEqual({ highlights: 1, tooltips: 1 }),
    )

    dispose()
  })

  it('should clear the highlight of a selected issue before re-running an audit while overlays are hidden', async () => {
    const image = document.body.appendChild(document.createElement('img'))
    image.id = 'bad-image'
    const host = document.body.appendChild(document.createElement('div'))
    const dispose = render(
      () => createComponent(Devtools, { theme: 'dark', devtoolsOpen: true }),
      host,
    )
    flush()
    const button = (text: string) =>
      [...host.querySelectorAll('button')].find(
        (element) => element.textContent === text,
      )!

    vi.mocked(runAudit).mockResolvedValueOnce(audit)
    button('Run Audit').click()
    await vi.waitFor(() =>
      expect(overlayCount()).toStrictEqual({ highlights: 1, tooltips: 1 }),
    )

    button('Hide Overlays').click()
    flush()
    expect(overlayCount()).toStrictEqual({ highlights: 0, tooltips: 0 })

    host.querySelector<HTMLButtonElement>('article button')!.click()
    flush()
    expect(overlayCount()).toStrictEqual({ highlights: 1, tooltips: 1 })

    let finishAudit!: (result: A11yAuditResult) => void
    vi.mocked(runAudit).mockImplementationOnce(
      () => new Promise((resolve) => (finishAudit = resolve)),
    )
    button('Run Audit').click()
    flush()

    expect(overlayCount()).toStrictEqual({ highlights: 0, tooltips: 0 })

    finishAudit(audit)
    await vi.waitFor(() => expect(button('Run Audit')).toBeInTheDocument())
    flush()
    expect(overlayCount()).toStrictEqual({ highlights: 0, tooltips: 0 })

    dispose()
  })
})
