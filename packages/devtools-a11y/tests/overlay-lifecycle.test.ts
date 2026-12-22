import { render } from '@solidjs/web'
import { createComponent, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
  url: 'https://example.test/',
  context: 'document',
  duration: 1,
}

const overlays = () => ({
  highlights: document.querySelectorAll('.tsd-a11y-highlight').length,
  tooltips: document.querySelectorAll('.tsd-a11y-tooltip').length,
})

function mountDevtools() {
  const [devtoolsOpen, setDevtoolsOpen] = createSignal(true)
  const host = document.body.appendChild(document.createElement('div'))
  const dispose = render(
    () =>
      createComponent(Devtools, {
        theme: 'dark',
        get devtoolsOpen() {
          return devtoolsOpen()
        },
      }),
    host,
  )
  const runButton = () =>
    [...host.querySelectorAll('button')].find(
      (button) => button.textContent === 'Run Audit',
    )!
  return { dispose, setDevtoolsOpen, runButton }
}

describe('accessibility overlays', () => {
  let resolveAudit: (result: A11yAuditResult) => void

  beforeEach(() => {
    const target = document.body.appendChild(document.createElement('img'))
    target.id = 'bad-image'
    vi.mocked(runAudit).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveAudit = resolve
        }),
    )
  })

  afterEach(() => {
    clearHighlights()
    document.body.replaceChildren()
    vi.mocked(runAudit).mockReset()
  })

  async function finishAudit() {
    resolveAudit(audit)
    await Promise.resolve()
    flush()
  }

  it('draws the overlays of a finished audit', async () => {
    const { dispose, runButton } = mountDevtools()
    flush()
    runButton().click()
    await finishAudit()
    expect(overlays()).toStrictEqual({ highlights: 1, tooltips: 1 })
    dispose()
  })

  it('removes the overlays when the panel is disposed', async () => {
    const { dispose, runButton } = mountDevtools()
    flush()
    runButton().click()
    await finishAudit()
    expect(overlays()).toStrictEqual({ highlights: 1, tooltips: 1 })

    dispose()
    expect(overlays()).toStrictEqual({ highlights: 0, tooltips: 0 })
  })

  it('removes the overlays when devtools closes and redraws them when it reopens', async () => {
    const { dispose, setDevtoolsOpen, runButton } = mountDevtools()
    flush()
    runButton().click()
    await finishAudit()
    expect(overlays()).toStrictEqual({ highlights: 1, tooltips: 1 })

    setDevtoolsOpen(false)
    flush()
    expect(overlays()).toStrictEqual({ highlights: 0, tooltips: 0 })

    setDevtoolsOpen(true)
    flush()
    expect(overlays()).toStrictEqual({ highlights: 1, tooltips: 1 })
    dispose()
  })

  it('does not draw a result that arrives while devtools is closed', async () => {
    const { dispose, setDevtoolsOpen, runButton } = mountDevtools()
    flush()
    runButton().click()
    setDevtoolsOpen(false)
    flush()
    await finishAudit()
    expect(overlays()).toStrictEqual({ highlights: 0, tooltips: 0 })

    setDevtoolsOpen(true)
    flush()
    expect(overlays()).toStrictEqual({ highlights: 1, tooltips: 1 })
    dispose()
  })
})
