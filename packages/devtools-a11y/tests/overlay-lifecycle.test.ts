import { render } from '@solidjs/web'
import { createComponent, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Devtools from '../src/core/components'
import { A11yDevtoolsCore } from '../src/core/core'
import { getSeverityStyle } from '../src/core/styles/severity-theme'
import { runAudit } from '../src/core/utils/ally-audit.utils'
import { clearHighlights } from '../src/core/utils/ui.utils'
import type { TanStackDevtoolsTheme } from '@tanstack/devtools-ui'
import type { A11yAuditResult, A11yIssue } from '../src/core/types/types'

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
  const [visible, setVisible] = createSignal<boolean | undefined>(undefined)
  const [theme, setTheme] = createSignal<TanStackDevtoolsTheme>('dark')
  const host = document.body.appendChild(document.createElement('div'))
  const dispose = render(
    () =>
      createComponent(Devtools, {
        get theme() {
          return theme()
        },
        get devtoolsOpen() {
          return devtoolsOpen()
        },
        get visible() {
          return visible()
        },
      }),
    host,
  )
  const runButton = () =>
    [...host.querySelectorAll('button')].find(
      (button) => button.textContent === 'Run Audit',
    )!
  const issueButton = (ruleId: string) =>
    [...host.querySelectorAll('button[aria-pressed]')].find((button) =>
      button.textContent.includes(ruleId),
    ) as HTMLButtonElement
  return {
    dispose,
    setDevtoolsOpen,
    setVisible,
    setTheme,
    runButton,
    issueButton,
  }
}

const secondIssue: A11yIssue = {
  ...audit.issues[0]!,
  id: 'issue-2',
  ruleId: 'button-name',
  impact: 'serious',
  nodes: [
    {
      selector: '#bad-button',
      html: '<button id="bad-button"></button>',
      failureSummary: 'Missing name',
    },
  ],
}

const overlayStyle = () =>
  document.getElementById('tsd-a11y-highlight-styles')?.textContent ?? ''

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

  async function finishAudit(result = audit) {
    resolveAudit(result)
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

  describe('when another plugin tab of the same group is shown', () => {
    it('removes the overlays while the tab is hidden and redraws them when it is shown', async () => {
      const { dispose, setVisible, runButton } = mountDevtools()
      flush()
      runButton().click()
      await finishAudit()
      expect(overlays()).toStrictEqual({ highlights: 1, tooltips: 1 })

      setVisible(false)
      flush()
      expect(overlays()).toStrictEqual({ highlights: 0, tooltips: 0 })

      setVisible(true)
      flush()
      expect(overlays()).toStrictEqual({ highlights: 1, tooltips: 1 })
      dispose()
    })

    it('treats an undefined visible as shown', async () => {
      const { dispose, setVisible, runButton } = mountDevtools()
      flush()
      runButton().click()
      await finishAudit()

      setVisible(false)
      flush()
      expect(overlays()).toStrictEqual({ highlights: 0, tooltips: 0 })

      setVisible(undefined)
      flush()
      expect(overlays()).toStrictEqual({ highlights: 1, tooltips: 1 })
      dispose()
    })

    it('does not draw a result that arrives while the tab is hidden', async () => {
      const { dispose, setVisible, runButton } = mountDevtools()
      flush()
      runButton().click()
      setVisible(false)
      flush()
      await finishAudit()
      expect(overlays()).toStrictEqual({ highlights: 0, tooltips: 0 })

      setVisible(true)
      flush()
      expect(overlays()).toStrictEqual({ highlights: 1, tooltips: 1 })
      dispose()
    })

    it('removes and redraws the overlays when the core gets visible through update', async () => {
      const host = document.body.appendChild(document.createElement('div'))
      const core = new A11yDevtoolsCore()
      await core.mount(host, { theme: 'dark', devtoolsOpen: true })
      const runButton = await vi.waitFor(() => {
        flush()
        const button = [...host.querySelectorAll('button')].find(
          (element) => element.textContent === 'Run Audit',
        )
        expect(button).toBeDefined()
        return button!
      })
      runButton.click()
      await finishAudit()
      expect(overlays()).toStrictEqual({ highlights: 1, tooltips: 1 })

      // Not yet a key of the core props type, so passed as a variable.
      const hidden = {
        theme: 'dark',
        devtoolsOpen: true,
        visible: false,
      } as const
      core.update(hidden)
      flush()
      expect(overlays()).toStrictEqual({ highlights: 0, tooltips: 0 })

      const shown = {
        theme: 'dark',
        devtoolsOpen: true,
        visible: true,
      } as const
      core.update(shown)
      flush()
      expect(overlays()).toStrictEqual({ highlights: 1, tooltips: 1 })
      core.unmount()
    })
  })

  describe('when the devtools theme changes', () => {
    it('recolors the overlays without querying the issue selectors again', async () => {
      const { dispose, setTheme, runButton } = mountDevtools()
      flush()
      runButton().click()
      await finishAudit()
      expect(overlays()).toStrictEqual({ highlights: 1, tooltips: 1 })

      const replacement = document.createElement('img')
      replacement.id = 'bad-image'
      document.getElementById('bad-image')!.replaceWith(replacement)
      expect(overlays()).toStrictEqual({ highlights: 0, tooltips: 1 })

      setTheme('light')
      flush()
      expect(replacement).not.toHaveClass('tsd-a11y-highlight')
      expect(overlays()).toStrictEqual({ highlights: 0, tooltips: 1 })
      dispose()
    })

    it('does not query the issue selectors again when the core gets the new theme through update', async () => {
      const host = document.body.appendChild(document.createElement('div'))
      const core = new A11yDevtoolsCore()
      await core.mount(host, { theme: 'dark', devtoolsOpen: true })
      const runButton = await vi.waitFor(() => {
        flush()
        const button = [...host.querySelectorAll('button')].find(
          (element) => element.textContent === 'Run Audit',
        )
        expect(button).toBeDefined()
        return button!
      })
      runButton.click()
      await finishAudit()
      expect(overlays()).toStrictEqual({ highlights: 1, tooltips: 1 })

      const replacement = document.createElement('img')
      replacement.id = 'bad-image'
      document.getElementById('bad-image')!.replaceWith(replacement)

      core.update({ theme: 'light', devtoolsOpen: true })
      flush()
      expect(replacement).not.toHaveClass('tsd-a11y-highlight')
      expect(overlays()).toStrictEqual({ highlights: 0, tooltips: 1 })
      expect(overlayStyle()).toContain(
        getSeverityStyle('critical', 'light').colors.border,
      )
      core.unmount()
    })

    it('rewrites the injected overlay style with the new theme colors', async () => {
      const { dispose, setTheme, runButton } = mountDevtools()
      flush()
      runButton().click()
      await finishAudit()
      const dark = getSeverityStyle('critical', 'dark').colors
      const light = getSeverityStyle('critical', 'light').colors
      expect(dark.border).not.toBe(light.border)
      expect(overlayStyle()).toContain(dark.border)

      setTheme('light')
      flush()
      expect(
        document.querySelectorAll('#tsd-a11y-highlight-styles'),
      ).toHaveLength(1)
      expect(overlayStyle()).toContain(light.border)
      expect(overlayStyle()).not.toContain(dark.border)
      dispose()
    })

    it('keeps the highlight of a selected issue', async () => {
      const button = document.body.appendChild(document.createElement('button'))
      button.id = 'bad-button'
      const { dispose, setTheme, runButton, issueButton } = mountDevtools()
      flush()
      runButton().click()
      await finishAudit({ ...audit, issues: [...audit.issues, secondIssue] })
      expect(overlays()).toStrictEqual({ highlights: 2, tooltips: 2 })

      issueButton('button-name').click()
      flush()
      expect(overlays()).toStrictEqual({ highlights: 1, tooltips: 1 })
      expect(button).toHaveClass('tsd-a11y-highlight')

      setTheme('light')
      flush()
      expect(overlays()).toStrictEqual({ highlights: 1, tooltips: 1 })
      expect(button).toHaveClass('tsd-a11y-highlight')
      expect(overlayStyle()).toContain(
        getSeverityStyle('serious', 'light').colors.border,
      )
      dispose()
    })
  })
})
