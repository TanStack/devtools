import { render } from '@solidjs/web'
import { ClientEventBus } from '@tanstack/devtools-event-bus/client'
import {
  DEVTOOLS_FONT_STYLE_ID,
  DEVTOOLS_FORCED_COLORS_STYLE_ID,
  resolveSemanticTheme,
} from '@tanstack/devtools-ui/internal'
import { createComponent, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DevtoolsProvider } from '../src/context/devtools-context'
import { PiPProvider } from '../src/context/pip-context'
import DevTools from '../src/devtools'
import { PluginSectionComponent } from '../src/tabs/marketplace/plugin-section'
import {
  MAX_ACTIVE_PLUGINS,
  PANEL_CLOSE_THRESHOLD,
  PANEL_MAX_VIEWPORT_RATIO,
  PANE_CARD_INSET,
  PLUGINS_STRIP_HEIGHT,
  PLUGIN_SPLITTER_SIZE,
  WORKBENCH_GUTTER,
  WORKBENCH_HEADER_HEIGHT,
} from '../src/utils/constants'
import { flattenTabs } from '../src/utils/layout-tree'
import {
  TANSTACK_DEVTOOLS_SETTINGS,
  TANSTACK_DEVTOOLS_STATE,
} from '../src/utils/storage'
import type {
  TanStackDevtoolsConfig,
  TanStackDevtoolsPlugin,
  TanStackDevtoolsPluginProps,
} from '../src/context/devtools-context'

const events: Array<string> = []
const disposers: Array<() => void> = []
const originalInnerWidth = window.innerWidth
const originalInnerHeight = window.innerHeight
let popup: Window

const plugin = (id: string): TanStackDevtoolsPlugin => ({
  id,
  name: (heading) => {
    heading.textContent = `Plugin ${id}`
  },
  render: (mount, props: TanStackDevtoolsPluginProps) => {
    events.push(`render:${id}:${props.theme}:${props.devtoolsOpen}`)
    mount.textContent = id
  },
  destroy: (pluginId) => events.push(`destroy:${pluginId}`),
})

/**
 * Close an open plugin. Its strip entry is gone once it has a pane — the pane's
 * own tab is the only place it is selected or closed.
 */
const closePane = (pluginId: string) => {
  const control = document.querySelector<HTMLButtonElement>(
    `[data-testid="plugin-tab-close-${pluginId}"]`,
  )
  expect(control, `missing close control for ${pluginId}`).not.toBeNull()
  control!.click()
}

const expectSeparatorValue = (separator: HTMLElement, value: number) => {
  // oxlint-disable-next-line jest-dom/prefer-to-have-value -- 'toHaveValue' does not read 'aria-valuenow' on role="separator"
  expect(separator).toHaveAttribute('aria-valuenow', String(value))
}

const click = (name: string) => {
  const control = [
    ...document.querySelectorAll<HTMLElement>('button,[role="button"]'),
  ].find(
    (node) =>
      node.getAttribute('aria-label') === name ||
      node.textContent.trim() === name,
  )
  expect(control, `missing control ${name}`).toBeDefined()
  control!.click()
}

type AuthoredStyleRule = {
  conditions: Array<string>
  selector: string
  cssText: string
}

const collectStyleRules = (
  rules: CSSRuleList,
  conditions: Array<string> = [],
): Array<AuthoredStyleRule> =>
  [...rules].flatMap((rule) => {
    const grouping = rule as CSSRule & {
      cssRules?: CSSRuleList
      conditionText?: string
      media?: MediaList
    }
    if (grouping.cssRules) {
      const condition = grouping.conditionText || grouping.media?.mediaText
      const nestedRules = collectStyleRules(
        grouping.cssRules,
        condition ? [...conditions, condition] : conditions,
      )
      if (nestedRules.length > 0) return nestedRules

      const mediaText = grouping.media?.mediaText
      if (mediaText) {
        const body = rule.cssText
          .replace(/^@media[^{}]+\{/, '')
          .replace(/\}$/, '')
        return [...body.matchAll(/([^{}]+)\{([^{}]+)\}/g)].map((match) => ({
          conditions: [...conditions, mediaText],
          selector: match[1]!.trim(),
          cssText: `${match[1]!.trim()} { ${match[2]!.trim()} }`,
        }))
      }
    }
    const styleRule = rule as CSSStyleRule
    return styleRule.selectorText
      ? [
          {
            conditions,
            selector: String(styleRule.selectorText),
            cssText: rule.cssText,
          },
        ]
      : []
  })

const authoredStyleRules = () =>
  [...document.styleSheets].flatMap((sheet) => {
    try {
      return collectStyleRules(sheet.cssRules)
    } catch {
      return []
    }
  })

const mountWorkbench = (
  plugins: Array<TanStackDevtoolsPlugin>,
  config: Partial<TanStackDevtoolsConfig> = {},
  onSetPlugins?: (
    setPlugins: (plugins: Array<TanStackDevtoolsPlugin>) => void,
  ) => void,
) => {
  const host = document.body.appendChild(document.createElement('div'))
  const dispose = render(
    () =>
      createComponent(DevtoolsProvider, {
        plugins,
        config: { defaultOpen: true, ...config } as TanStackDevtoolsConfig,
        onSetPlugins,
        get children() {
          return createComponent(PiPProvider, {
            get children() {
              return createComponent(DevTools, {})
            },
          })
        },
      }),
    host,
  )
  disposers.push(dispose)
  return host
}

describe('workbench', { timeout: 30_000 }, () => {
  beforeEach(() => {
    events.length = 0
    localStorage.clear()
    delete document.documentElement.dataset.tanstackDevtoolsTheme
    history.replaceState({}, '', '/')
    vi.stubGlobal(
      'ResizeObserver',
      class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    const popupDocument = document.implementation.createHTMLDocument('PiP')
    const listeners = new Map<string, EventListener>()
    popup = {
      document: popupDocument,
      close: vi.fn<Window['close']>(),
      addEventListener: vi.fn<(type: string, listener: EventListener) => void>(
        (type, listener) => listeners.set(type, listener),
      ),
      removeEventListener: vi.fn<() => void>(),
      dispatchEvent: vi.fn<(event: Event) => boolean>((event) => {
        listeners.get(event.type)?.(event)
        return true
      }),
    } as unknown as Window
    vi.spyOn(window, 'open').mockReturnValue(popup)
  })

  afterEach(() => {
    try {
      while (disposers.length) disposers.pop()!()
      document.body.replaceChildren()
    } finally {
      vi.useRealTimers()
      vi.unstubAllEnvs()
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        value: originalInnerWidth,
      })
      Object.defineProperty(window, 'innerHeight', {
        configurable: true,
        value: originalInnerHeight,
      })
    }
  })

  describe('hideInAutomation', () => {
    const devtoolsRoot = () =>
      document.querySelector('[data-testid="tanstack_devtools"]')

    beforeEach(() => {
      // Playwright, Cypress, and Selenium set navigator.webdriver to true.
      Object.defineProperty(navigator, 'webdriver', {
        configurable: true,
        value: true,
      })
    })

    afterEach(() => {
      delete (navigator as { webdriver?: boolean }).webdriver
    })

    it('does not render in an automated browser when hideInAutomation is set', () => {
      mountWorkbench([plugin('one')], { hideInAutomation: true })

      expect(devtoolsRoot()).toBeNull()
      expect(events).toStrictEqual([])
    })

    it('ignores the open hotkey while hidden in an automated browser', () => {
      mountWorkbench([plugin('one')], {
        hideInAutomation: true,
        defaultOpen: false,
      })

      document.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: '~',
          ctrlKey: true,
          bubbles: true,
        }),
      )

      const stored = JSON.parse(
        localStorage.getItem(TANSTACK_DEVTOOLS_STATE) ?? '{}',
      )
      expect(stored.persistOpen).not.toBe(true)
    })

    it('uses the config over a stored hideInAutomation value', () => {
      localStorage.setItem(
        TANSTACK_DEVTOOLS_SETTINGS,
        JSON.stringify({ hideInAutomation: false }),
      )
      mountWorkbench([plugin('one')], { hideInAutomation: true })

      expect(devtoolsRoot()).toBeNull()
    })

    it('ignores Escape while hidden in an automated browser', () => {
      localStorage.setItem(
        TANSTACK_DEVTOOLS_STATE,
        JSON.stringify({ persistOpen: true }),
      )
      mountWorkbench([plugin('one')], { hideInAutomation: true })

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

      const stored = JSON.parse(localStorage.getItem(TANSTACK_DEVTOOLS_STATE)!)
      expect(stored.persistOpen).toBe(true)
    })

    it('still renders in an automated browser by default', () => {
      mountWorkbench([plugin('one')])

      expect(devtoolsRoot()?.childElementCount).toBeGreaterThan(0)
    })
  })

  it('keeps the secondary Plugins bar fixed-height without hover timers', () => {
    vi.useFakeTimers()
    expect({
      WORKBENCH_HEADER_HEIGHT,
      PANEL_CLOSE_THRESHOLD,
      PANEL_MAX_VIEWPORT_RATIO,
    }).toStrictEqual({
      WORKBENCH_HEADER_HEIGHT: 36,
      PANEL_CLOSE_THRESHOLD: 70,
      PANEL_MAX_VIEWPORT_RATIO: 0.9,
    })
    mountWorkbench([plugin('one')])
    const strip = document.querySelector<HTMLElement>(
      '[data-testid="plugins-strip"]',
    )!
    expect(getComputedStyle(strip).height).toBe('44px')
    const timersBeforeInteraction = vi.getTimerCount()
    strip.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    strip.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }))
    strip.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    strip.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    expect(getComputedStyle(strip).height).toBe('44px')
    expect(vi.getTimerCount()).toBe(timersBeforeInteraction)
  })

  it('closes only after pointer resize crosses from 70px to 69px', () => {
    localStorage.setItem(
      TANSTACK_DEVTOOLS_STATE,
      JSON.stringify({
        activeTab: 'plugins',
        activePlugins: [],
        height: 70,
        persistOpen: true,
      }),
    )
    mountWorkbench([plugin('one'), plugin('two')], {
      panelLocation: 'bottom',
    })
    const outerPanel = document.querySelector<HTMLElement>(
      '[data-testid="tanstack-devtools-panel"]',
    )!
    const contentPanel = document.querySelector<HTMLElement>(
      '[data-testid="tanstack-devtools-content-panel"]',
    )!
    vi.spyOn(contentPanel, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      top: 0,
      right: 800,
      bottom: 70,
      left: 0,
      width: 800,
      height: 70,
      toJSON: () => ({}),
    })
    const separator = document.querySelector<HTMLElement>('[role="separator"]')!
    const down = new MouseEvent('mousedown', {
      button: 0,
      bubbles: true,
      cancelable: true,
      clientY: 100,
    })
    separator.dispatchEvent(down)
    const move = new MouseEvent('mousemove', {
      bubbles: true,
      cancelable: true,
      clientY: 101,
    })
    try {
      document.dispatchEvent(move)
      expect(
        JSON.parse(localStorage.getItem(TANSTACK_DEVTOOLS_STATE)!).height,
      ).toBe(69)
      expect(outerPanel).toHaveAttribute('data-open', 'false')
    } finally {
      document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
    }
  })

  it('uses document client width and never draws an always-visible panel edge', () => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 1024,
    })
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(
      1007,
    )
    mountWorkbench([plugin('one')])
    const outerPanel = document.querySelector<HTMLElement>(
      '[data-testid="tanstack-devtools-panel"]',
    )!
    const contentPanel = document.querySelector<HTMLElement>(
      '[data-testid="tanstack-devtools-content-panel"]',
    )!
    expect(outerPanel).toHaveStyle({ inlineSize: '1007px' })
    expect(getComputedStyle(outerPanel).boxSizing).toBe('border-box')
    expect(getComputedStyle(outerPanel).borderTopStyle).toBe('none')
    expect(getComputedStyle(contentPanel).width).toBe('100%')
    expect(getComputedStyle(contentPanel).boxSizing).toBe('border-box')
  })

  it('tracks document client width changes without a window resize and disconnects its observer', () => {
    let width = 1007
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockImplementation(
      () => width,
    )
    const observeRoot = vi.fn<(element: Element) => void>()
    const disconnectRoot = vi.fn<() => void>()
    let observerCallback: ResizeObserverCallback | undefined
    vi.stubGlobal(
      'ResizeObserver',
      class ResizeObserver {
        private readonly callback: ResizeObserverCallback
        private observesRoot = false

        constructor(callback: ResizeObserverCallback) {
          this.callback = callback
        }
        observe = (element: Element) => {
          if (element !== document.documentElement) return
          this.observesRoot = true
          observerCallback = this.callback
          observeRoot(element)
        }
        unobserve() {}
        disconnect = () => {
          if (this.observesRoot) disconnectRoot()
        }
      },
    )

    mountWorkbench([plugin('one')])
    const outerPanel = document.querySelector<HTMLElement>(
      '[data-testid="tanstack-devtools-panel"]',
    )!
    expect(observeRoot).toHaveBeenCalledWith(document.documentElement)
    expect(outerPanel).toHaveStyle({ inlineSize: '1007px' })

    width = 991
    observerCallback!([], {} as ResizeObserver)
    flush()
    expect(outerPanel).toHaveStyle({ inlineSize: '991px' })

    disposers.pop()!()
    expect(disconnectRoot).toHaveBeenCalledTimes(1)
  })

  it.each(['bottom', 'top'] as const)(
    'folds only the subheader on a %s panel, leaving the panel and content alone',
    (panelLocation) => {
      localStorage.setItem(
        TANSTACK_DEVTOOLS_STATE,
        JSON.stringify({
          activeTab: 'plugins',
          activePlugins: ['one'],
          height: 417,
          persistOpen: true,
        }),
      )
      mountWorkbench([plugin('one')], { panelLocation })
      const outerPanel = document.querySelector<HTMLElement>(
        '[data-testid="tanstack-devtools-panel"]',
      )!
      const toggle = () =>
        document.querySelector<HTMLButtonElement>(
          '[data-testid="workbench-collapse-toggle"]',
        )!

      expect(toggle()).toHaveAttribute('type', 'button')
      expect(toggle()).toHaveAttribute('data-tsd-control')
      expect(toggle()).toHaveAttribute('aria-expanded', 'true')

      toggle().click()

      // The subheader is the only thing that goes. It stays mounted so it can
      // slide, but folded shut it is inert and out of the accessibility tree.
      // The panel stays open, keeps its height, and the plugin stays mounted
      // and running.
      const strip = document.querySelector('[data-testid="plugins-strip"]')!
      expect(strip).toHaveAttribute('data-collapsed', 'true')
      expect(strip).toHaveAttribute('aria-hidden', 'true')
      expect(outerPanel).toHaveAttribute('data-open', 'true')
      expect(outerPanel).toHaveAttribute('data-subheader-collapsed', 'true')
      expect(outerPanel).toHaveStyle({ transform: 'translateY(0px)' })
      expect(outerPanel).toHaveStyle({ height: '417px' })
      expect(
        document.querySelector('[data-testid="workbench-header"]'),
      ).not.toBeNull()
      expect(document.querySelector('[data-plugin-mount]')).not.toBeNull()
      expect(events).not.toContain('destroy:one')
      expect(toggle()).toHaveAttribute('aria-expanded', 'false')
      expect(toggle()).toHaveAttribute(
        'aria-label',
        'Show the plugin and section tabs',
      )
      const storedFolded = JSON.parse(
        localStorage.getItem(TANSTACK_DEVTOOLS_STATE)!,
      )
      expect(storedFolded.height).toBe(417)
      expect(storedFolded.persistOpen).toBe(true)
      expect(storedFolded.subheaderCollapsed).toBe(true)

      toggle().click()
      expect(outerPanel).toHaveAttribute('data-subheader-collapsed', 'false')
      expect(strip).not.toHaveAttribute('data-collapsed')
      expect(strip).not.toHaveAttribute('aria-hidden')
      expect(outerPanel).toHaveStyle({ height: '417px' })
      expect(document.querySelector('[data-plugin-mount]')).not.toBeNull()
      expect(
        JSON.parse(localStorage.getItem(TANSTACK_DEVTOOLS_STATE)!)
          .subheaderCollapsed,
      ).toBe(false)
      expect(events).not.toContain('destroy:one')
    },
  )

  it('hides the fold tab on destinations that have no subheader', () => {
    mountWorkbench([plugin('one')])
    const toggle = () =>
      document.querySelector('[data-testid="workbench-collapse-toggle"]')

    expect(toggle()).not.toBeNull()
    click('Marketplace')
    expect(toggle()).toBeNull()
    click('Settings')
    expect(toggle()).toBeNull()
    click('SEO')
    expect(toggle()).not.toBeNull()
    click('Plugins')
    expect(toggle()).not.toBeNull()
  })

  it.each([
    [
      'the trigger',
      () => {
        click('Close TanStack Devtools')
        click('Open TanStack Devtools')
      },
    ],
    [
      'the open hotkey',
      () => {
        click('Close TanStack Devtools')
        document.dispatchEvent(
          new KeyboardEvent('keydown', {
            key: '~',
            ctrlKey: true,
            bubbles: true,
          }),
        )
      },
    ],
  ] as const)(
    'keeps a folded subheader folded across a close and reopen through %s',
    async (_, openDevtools) => {
      mountWorkbench([plugin('one')])
      await Promise.resolve()
      const outerPanel = document.querySelector<HTMLElement>(
        '[data-testid="tanstack-devtools-panel"]',
      )!
      const collapse = document.querySelector<HTMLButtonElement>(
        '[data-testid="workbench-collapse-toggle"]',
      )!

      collapse.click()
      expect(outerPanel).toHaveAttribute('data-subheader-collapsed', 'true')

      openDevtools()
      expect(outerPanel).toHaveAttribute('data-open', 'true')
      // Folding the subheader is independent of opening and closing the panel.
      expect(outerPanel).toHaveAttribute('data-subheader-collapsed', 'true')
    },
  )

  it('keeps a folded subheader folded when an external event opens Devtools', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.resetModules()
    const [
      { default: EventDrivenDevTools },
      { DevtoolsProvider: EventDrivenDevtoolsProvider },
      { PiPProvider: EventDrivenPiPProvider },
      // `resetModules` gives these imports their own copy of Solid, so render
      // and flush with that copy rather than the one the setup file flushes.
      { createComponent: createEventDriven, flush: flushEventDriven },
      { render: renderEventDriven },
    ] = await Promise.all([
      import('../src/devtools'),
      import('../src/context/devtools-context'),
      import('../src/context/pip-context'),
      import('solid-js'),
      import('@solidjs/web'),
    ])
    const eventBus = new ClientEventBus()
    eventBus.start()
    try {
      const host = document.body.appendChild(document.createElement('div'))
      const dispose = renderEventDriven(
        () =>
          createEventDriven(EventDrivenDevtoolsProvider, {
            plugins: [plugin('one')],
            config: { defaultOpen: true } as TanStackDevtoolsConfig,
            get children() {
              return createEventDriven(EventDrivenPiPProvider, {
                get children() {
                  return createEventDriven(EventDrivenDevTools, {})
                },
              })
            },
          }),
        host,
      )
      disposers.push(dispose)
      const outerPanel = document.querySelector<HTMLElement>(
        '[data-testid="tanstack-devtools-panel"]',
      )!
      const collapse = document.querySelector<HTMLButtonElement>(
        '[data-testid="workbench-collapse-toggle"]',
      )!

      collapse.click()
      flushEventDriven()
      expect(outerPanel).toHaveAttribute('data-subheader-collapsed', 'true')

      window.dispatchEvent(
        new CustomEvent('tanstack-dispatch-event', {
          detail: {
            type: 'tanstack-devtools-core:trigger-toggled',
            payload: { isOpen: true },
            pluginId: 'tanstack-devtools-core',
          },
        }),
      )
      flushEventDriven()

      expect(outerPanel).toHaveAttribute('data-subheader-collapsed', 'true')
    } finally {
      eventBus.stop()
    }
  })

  it('keeps a folded subheader folded across a remount', async () => {
    mountWorkbench([plugin('one')])
    await Promise.resolve()
    document
      .querySelector<HTMLButtonElement>(
        '[data-testid="workbench-collapse-toggle"]',
      )!
      .click()
    expect(
      document.querySelector('[data-testid="tanstack-devtools-panel"]'),
    ).toHaveAttribute('data-subheader-collapsed', 'true')

    disposers.pop()!()
    mountWorkbench([plugin('one')])
    await Promise.resolve()
    expect(
      document.querySelector('[data-testid="tanstack-devtools-panel"]'),
    ).toHaveAttribute('data-subheader-collapsed', 'true')
  })

  it.each([
    ['bottom', 'ArrowUp', 410],
    ['bottom', 'ArrowDown', 390],
    ['top', 'ArrowDown', 410],
    ['top', 'ArrowUp', 390],
  ] as const)('resizes a %s panel with %s', (panelLocation, key, expected) => {
    mountWorkbench([plugin('one')], { panelLocation })
    const separator = document.querySelector<HTMLElement>('[role="separator"]')!
    separator.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true }),
    )
    expectSeparatorValue(separator, expected)
    expect(separator).toHaveAttribute('data-tsd-control')
    expect(separator).toHaveAttribute('data-tsd-separator')
  })

  it('supports Shift, Home, End, 90% clamp, and PiP stylesheet installation', () => {
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: 1000,
    })
    mountWorkbench([plugin('one')])
    const separator = document.querySelector<HTMLElement>('[role="separator"]')!
    separator.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowUp',
        shiftKey: true,
        bubbles: true,
      }),
    )
    expectSeparatorValue(separator, 450)
    separator.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Home', bubbles: true }),
    )
    expectSeparatorValue(separator, 70)
    separator.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
    )
    expectSeparatorValue(separator, 900)
    const attachedHeight = JSON.parse(
      localStorage.getItem(TANSTACK_DEVTOOLS_STATE)!,
    ).height
    click('Detach TanStack Devtools')
    expect(popup.document.querySelector('[role="separator"]')).toBeNull()
    expect(popup.document.getElementById(DEVTOOLS_FONT_STYLE_ID)).not.toBeNull()
    expect(
      popup.document.getElementById(DEVTOOLS_FORCED_COLORS_STYLE_ID),
    ).not.toBeNull()
    popup.dispatchEvent(new Event('pagehide'))
    expect(
      JSON.parse(localStorage.getItem(TANSTACK_DEVTOOLS_STATE)!).height,
    ).toBe(attachedHeight)
  })

  it('moves the theme attribute into PiP and restores the main document on close', () => {
    document.documentElement.dataset.tanstackDevtoolsTheme = 'host'
    mountWorkbench([plugin('one')], { theme: 'dark' })
    expect(document.documentElement.dataset.tanstackDevtoolsTheme).toBe('dark')

    click('Detach TanStack Devtools')
    expect(popup.document.documentElement.dataset.tanstackDevtoolsTheme).toBe(
      'dark',
    )
    expect(document.documentElement.dataset.tanstackDevtoolsTheme).toBe('host')

    popup.dispatchEvent(new Event('pagehide'))
    flush()
    expect(document.documentElement.dataset.tanstackDevtoolsTheme).toBe('dark')
  })

  describe('copying <style> elements into PiP', () => {
    let source: HTMLStyleElement

    beforeEach(() => {
      // Stylesheets are only parsed in a document that has a window.
      const frame = document.body.appendChild(document.createElement('iframe'))
      Object.assign(popup, { document: frame.contentDocument })
      source = document.createElement('style')
      document.head.appendChild(source)
    })

    afterEach(() => source.remove())

    const detachedStyles = () => {
      mountWorkbench([plugin('one')])
      click('Detach TanStack Devtools')
      return [...popup.document.querySelectorAll('style')].map(
        (style) => style.textContent,
      )
    }

    const detachedCopy = (css: string) => {
      detachedStyles()
      return [...popup.document.querySelectorAll('style')].find((style) =>
        style.textContent.includes(css),
      )!
    }

    it('keeps a shorthand with var() that a longhand partly overrides', () => {
      const css = '.plugin-a { padding: var(--size); padding-left: 6px; }'
      source.textContent = css
      // The reason to copy the text: the serialized rule has lost the variable.
      expect(source.sheet!.cssRules[0]!.cssText).not.toContain('var(--size)')

      expect(detachedStyles()).toContain(css)
    })

    it('keeps rules added with insertRule()', () => {
      source.textContent = '.plugin-a { color: red; }'
      source.sheet!.insertRule('.plugin-b { color: blue; }', 1)

      const css = detachedStyles().join('\n')
      expect(css).toContain('.plugin-a {')
      expect(css).toContain('.plugin-b {')
    })

    it('leaves out rules removed with deleteRule()', () => {
      source.textContent =
        '.plugin-a { color: red; } .plugin-b { color: blue; }'
      source.sheet!.deleteRule(0)

      const css = detachedStyles().join('\n')
      expect(css).not.toContain('.plugin-a {')
      expect(css).toContain('.plugin-b {')
    })

    it('includes the styles that detaching itself adds', () => {
      mountWorkbench([plugin('one')])
      const goober = document.querySelector<HTMLStyleElement>('#_goober')!
      // jsdom's `ownerNode` is not the element itself, so the copy gets no id.
      Object.defineProperty(goober.sheet, 'ownerNode', { value: goober })
      const attachedCss = goober.textContent

      click('Detach TanStack Devtools')

      // The detached panel has its own class, created after the styles are copied.
      expect(goober.textContent).not.toBe(attachedCss)
      expect(popup.document.querySelector('#_goober')!.textContent).toBe(
        goober.textContent,
      )
    })

    it('keeps the media and disabled state', () => {
      source.textContent = '.plugin-a { color: red; }'
      // jsdom does not pass the element's attribute on to the sheet.
      source.sheet!.media.mediaText = 'print'
      source.sheet!.disabled = true

      const copy = detachedCopy('.plugin-a {')
      expect(copy.media).toBe('print')
      expect(copy.sheet!.disabled).toBe(true)
    })

    it('keeps the disabled state of a sheet with rules added with insertRule()', () => {
      source.textContent = '.plugin-a { color: red; }'
      source.sheet!.insertRule('.plugin-b { color: blue; }', 1)
      source.sheet!.disabled = true

      const copy = detachedCopy('.plugin-a {')
      expect(copy.textContent).toContain('.plugin-b {')
      expect(copy.sheet!.disabled).toBe(true)
    })

    it('keeps the media and disabled state of a sheet it can only link to', () => {
      const sheet = {
        href: 'https://example.com/plugin.css',
        type: 'text/css',
        media: { mediaText: 'print', toString: () => 'print' },
        disabled: true,
        get cssRules() {
          throw new DOMException('', 'SecurityError')
        },
      }
      vi.spyOn(document, 'styleSheets', 'get').mockReturnValue([
        sheet,
      ] as unknown as StyleSheetList)
      detachedStyles()

      const link = popup.document.querySelector('link')!
      expect(link.href).toBe('https://example.com/plugin.css')
      expect(link.media).toBe('print')
      expect(link.disabled).toBe(true)
    })
  })

  it('copies adopted stylesheets into PiP with their order, media and disabled state', () => {
    // jsdom has no constructed stylesheets, so stand in for the two windows'.
    class PopupStyleSheet {
      cssText = ''
      constructor(readonly options: CSSStyleSheetInit) {}
      replaceSync(cssText: string) {
        this.cssText = cssText
      }
    }
    const adopted = (
      rules: Array<string>,
      { mediaText = '', disabled = false } = {},
    ) => ({
      cssRules: rules.map((cssText) => ({ cssText })),
      media: { mediaText },
      disabled,
    })
    Object.assign(popup, { CSSStyleSheet: PopupStyleSheet })
    Object.defineProperty(document, 'adoptedStyleSheets', {
      configurable: true,
      value: [
        adopted(['.a { color: red; }', '.b { color: blue; }']),
        adopted(['.a { color: green; }'], {
          mediaText: 'print',
          disabled: true,
        }),
      ],
    })

    try {
      mountWorkbench([plugin('one')])
      click('Detach TanStack Devtools')

      const copies = popup.document.adoptedStyleSheets
      expect(copies).toStrictEqual([
        expect.any(PopupStyleSheet),
        expect.any(PopupStyleSheet),
      ])
      expect(copies).toMatchObject([
        {
          cssText: '.a { color: red; }\n.b { color: blue; }',
          options: { media: '', disabled: false },
        },
        {
          cssText: '.a { color: green; }',
          options: { media: 'print', disabled: true },
        },
      ])
    } finally {
      delete (document as Partial<Document>).adoptedStyleSheets
    }
  })

  describe('returning adopted stylesheets from PiP', () => {
    // jsdom has no constructed stylesheets, so stand in for them. Like a browser, drop an empty
    // declaration when parsing: a rebuilt sheet can serialize differently from its original.
    class ConstructedStyleSheet {
      cssRules: Array<{ cssText: string }> = []
      media: { mediaText: string }
      disabled: boolean
      constructor({ media = '', disabled = false }: CSSStyleSheetInit = {}) {
        this.media = { mediaText: String(media) }
        this.disabled = disabled
      }
      replaceSync(cssText: string) {
        this.cssRules = cssText
          .split('\n')
          .map((rule) => ({ cssText: rule.replace('padding-right: ; ', '') }))
      }
    }
    class PopupStyleSheet extends ConstructedStyleSheet {}

    const popupSheet = (cssText: string, options?: CSSStyleSheetInit) => {
      const sheet = new PopupStyleSheet(options)
      sheet.cssRules = [{ cssText }]
      return sheet as unknown as CSSStyleSheet
    }
    const detach = () => {
      click('Detach TanStack Devtools')
      flush()
    }
    const closePopup = () => {
      popup.dispatchEvent(new Event('pagehide'))
      flush()
    }
    const addToPopup = (...sheets: Array<CSSStyleSheet>) => {
      popup.document.adoptedStyleSheets = [
        ...popup.document.adoptedStyleSheets,
        ...sheets,
      ]
    }

    beforeEach(() => {
      vi.stubGlobal('CSSStyleSheet', ConstructedStyleSheet)
      Object.assign(popup, { CSSStyleSheet: PopupStyleSheet })
      const pageSheet = new ConstructedStyleSheet()
      pageSheet.cssRules = [{ cssText: '.page { padding-right: ; top: 0; }' }]
      Object.defineProperty(document, 'adoptedStyleSheets', {
        configurable: true,
        writable: true,
        value: [pageSheet],
      })
    })

    afterEach(() => {
      delete (document as Partial<Document>).adoptedStyleSheets
    })

    it('rebuilds the sheets a plugin added when the user closes the window', () => {
      const [pageSheet] = document.adoptedStyleSheets
      mountWorkbench([plugin('one')])
      detach()
      addToPopup(
        popupSheet('.a { color: red; }'),
        popupSheet('.b { color: blue; }', { media: 'print', disabled: true }),
      )
      closePopup()

      const [first, ...returned] = document.adoptedStyleSheets
      expect(first).toBe(pageSheet)
      expect(returned).toMatchObject([
        {
          cssRules: [{ cssText: '.a { color: red; }' }],
          media: { mediaText: '' },
          disabled: false,
        },
        {
          cssRules: [{ cssText: '.b { color: blue; }' }],
          media: { mediaText: 'print' },
          disabled: true,
        },
      ])
      // The page can't adopt a sheet that the popup constructed.
      for (const sheet of returned) {
        expect(sheet).not.toBeInstanceOf(PopupStyleSheet)
      }
    })

    it('returns the sheets before it closes the window itself', () => {
      mountWorkbench([plugin('one')])
      // Dispatching 'beforeunload' would also reach the listeners that earlier tests left behind.
      const addListener = vi.spyOn(window, 'addEventListener')
      detach()
      const onBeforeUnload = addListener.mock.calls.find(
        ([type]) => type === 'beforeunload',
      )![1] as EventListener
      addToPopup(popupSheet('.a { color: red; }'))
      const countOnClose: Array<number> = []
      vi.mocked(popup.close).mockImplementation(() => {
        countOnClose.push(document.adoptedStyleSheets.length)
      })
      onBeforeUnload(new Event('beforeunload'))

      expect(countOnClose).toStrictEqual([2])
    })

    it('does not pile up sheets when detached and closed repeatedly', () => {
      mountWorkbench([plugin('one')])
      for (let cycle = 0; cycle < 3; cycle++) {
        detach()
        addToPopup(popupSheet('.a { padding-right: ; padding-left: 6px; }'))
        closePopup()
        expect(document.adoptedStyleSheets).toHaveLength(2)
      }
    })

    it('does not bring back a sheet the page removed while detached', () => {
      mountWorkbench([plugin('one')])
      detach()
      document.adoptedStyleSheets = []
      closePopup()

      expect(document.adoptedStyleSheets).toHaveLength(0)
    })
  })

  describe('returning <style> and <link> elements from PiP', () => {
    beforeEach(() => {
      // Stylesheets are only parsed in a document that has a window.
      const frame = document.body.appendChild(document.createElement('iframe'))
      Object.assign(popup, { document: frame.contentDocument })
    })

    afterEach(() => {
      for (const element of addedToPage()) element.remove()
    })

    const addedToPage = () => [
      ...document.head.querySelectorAll<HTMLElement>('[data-test-plugin]'),
    ]
    const detach = () => {
      click('Detach TanStack Devtools')
      flush()
    }
    const closePopup = () => {
      popup.dispatchEvent(new Event('pagehide'))
      flush()
    }
    const addToPopup = <TTag extends 'style' | 'link'>(
      tag: TTag,
      properties: Partial<HTMLElementTagNameMap[TTag]>,
    ) => {
      const element = popup.document.createElement(tag)
      element.dataset.testPlugin = ''
      Object.assign(element, properties)
      popup.document.head.appendChild(element)
      return element
    }

    it('moves the elements a plugin added when the user closes the window', () => {
      const css = '.plugin-a { padding: var(--size); padding-left: 6px; }'
      mountWorkbench([plugin('one')])
      detach()
      const style = addToPopup('style', { textContent: css, media: 'print' })
      const link = addToPopup('link', {
        rel: 'stylesheet',
        href: 'https://example.com/plugin.css',
      })
      closePopup()

      // The same elements, so that a plugin can still update or remove them.
      const [first, second, ...rest] = addedToPage()
      expect(first).toBe(style)
      expect(second).toBe(link)
      expect(rest).toHaveLength(0)
      expect(style.textContent).toBe(css)
      expect(style.media).toBe('print')
    })

    it('keeps changes made through the CSSOM', () => {
      mountWorkbench([plugin('one')])
      detach()
      const style = addToPopup('style', {
        textContent: '.plugin-a { color: red; } .plugin-b { color: blue; }',
      })
      style.sheet!.deleteRule(0)
      style.sheet!.insertRule('.plugin-c { color: green; }', 1)
      style.disabled = true
      closePopup()

      expect(addedToPage()).toStrictEqual([style])
      expect(
        [...style.sheet!.cssRules].map(
          (rule) => (rule as CSSStyleRule).selectorText,
        ),
      ).toStrictEqual(['.plugin-b', '.plugin-c'])
      expect(style.disabled).toBe(true)
    })

    it('returns the elements before it closes the window itself', () => {
      mountWorkbench([plugin('one')])
      // Dispatching 'beforeunload' would also reach the listeners that earlier tests left behind.
      const addListener = vi.spyOn(window, 'addEventListener')
      detach()
      const onBeforeUnload = addListener.mock.calls.find(
        ([type]) => type === 'beforeunload',
      )![1] as EventListener
      addToPopup('style', { textContent: '.plugin-a { color: red; }' })
      const countOnClose: Array<number> = []
      vi.mocked(popup.close).mockImplementation(() => {
        countOnClose.push(addedToPage().length)
      })
      onBeforeUnload(new Event('beforeunload'))

      expect(countOnClose).toStrictEqual([1])
    })

    it('leaves out the styles that the devtools put in the window', () => {
      mountWorkbench([plugin('one')])
      const styleCount = document.querySelectorAll('style, link').length
      detach()
      // Goober styles change while detached, and are synced into the popup's copy.
      for (const style of popup.document.querySelectorAll('style')) {
        style.textContent += '.changed { color: red; }'
      }
      closePopup()

      expect(document.querySelectorAll('style, link')).toHaveLength(styleCount)
    })

    it('does not pile up elements when detached and closed repeatedly', () => {
      mountWorkbench([plugin('one')])
      for (let cycle = 0; cycle < 3; cycle++) {
        detach()
        addToPopup('style', { textContent: '.plugin-a { color: red; }' })
        addToPopup('style', {}).sheet!.insertRule('.plugin-b { color: blue; }')
        addToPopup('link', {
          rel: 'stylesheet',
          href: 'https://example.com/plugin.css',
        })
        closePopup()
        expect(addedToPage()).toHaveLength(3)
      }
    })

    it('does not bring back styles that the page already has', () => {
      // Browsers serialize a shorthand with `var()` to empty declarations, which jsdom leaves out.
      // They are dropped when the serialized rule is parsed again.
      const insertRule = (style: HTMLStyleElement) => {
        style.sheet!.insertRule('.plugin-a { padding-left: 6px; }')
        Object.defineProperty(style.sheet!.cssRules[0]!, 'cssText', {
          value: '.plugin-a { padding-right: ; padding-left: 6px; }',
        })
      }
      const pageStyle = document.createElement('style')
      pageStyle.dataset.testPlugin = ''
      document.head.appendChild(pageStyle)
      insertRule(pageStyle)
      mountWorkbench([plugin('one')])
      detach()
      insertRule(addToPopup('style', {}))
      closePopup()

      expect(addedToPage()).toStrictEqual([pageStyle])
    })
  })

  it('keeps the active theme when another Devtools instance unmounts', () => {
    document.documentElement.dataset.tanstackDevtoolsTheme = 'host'
    mountWorkbench([plugin('one')], { theme: 'light' })
    mountWorkbench([plugin('two')], { theme: 'dark' })
    expect(document.documentElement.dataset.tanstackDevtoolsTheme).toBe('dark')

    disposers.pop()!()
    expect(document.documentElement.dataset.tanstackDevtoolsTheme).toBe('light')

    disposers.pop()!()
    expect(document.documentElement.dataset.tanstackDevtoolsTheme).toBe('host')
  })

  it('authors the 360px wordmark and reduced-motion CSS without JS state flags', () => {
    mountWorkbench([plugin('one')])
    const header = document.querySelector('[data-testid="workbench-header"]')!
    const wordmark = document.querySelector<HTMLElement>(
      '[data-testid="workbench-wordmark"]',
    )!
    expect(header).toHaveAttribute('aria-label', 'TanStack Devtools')
    const rules = authoredStyleRules()
    const wordmarkClasses = [...wordmark.classList]
    expect(
      rules.some(
        (rule) =>
          rule.conditions.some((condition) =>
            /max-width:\s*360px/i.test(condition),
          ) &&
          wordmarkClasses.some((className) =>
            rule.selector.includes(`.${className}`),
          ) &&
          /display:\s*none/i.test(rule.cssText),
      ),
    ).toBe(true)
    expect(
      rules.some(
        (rule) =>
          rule.conditions.some((condition) =>
            /prefers-reduced-motion:\s*reduce/i.test(condition),
          ) && /transition-duration:\s*0ms/i.test(rule.cssText),
      ),
    ).toBe(true)
  })

  it('keeps the workbench destinations ghosted, identifiable, and destination-scoped', () => {
    mountWorkbench([plugin('one')])
    const header = document.querySelector<HTMLElement>(
      '[data-testid="workbench-header"]',
    )!
    const logo = header.querySelector<HTMLElement>(
      '[data-testid="workbench-logo"]',
    )!
    const plugins = [
      ...header.querySelectorAll<HTMLButtonElement>('button'),
    ].find((button) => button.textContent.trim() === 'Plugins')!
    const seo = [...header.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent.trim() === 'SEO',
    )!
    const settings = header.querySelector<HTMLButtonElement>(
      'button[aria-label="Settings"]',
    )!

    // The palm emblem is inline SVG so it stays sharp and inherits the mark
    // color from the theme instead of being a filtered raster.
    expect(logo.querySelector('svg')).not.toBeNull()
    expect(logo.querySelector('img')).toBeNull()
    expect(settings).toHaveAttribute('title', 'Settings')
    expect(settings.textContent.trim()).toBe('')
    expect(settings.querySelector('svg')).not.toBeNull()
    for (const action of header.querySelectorAll<HTMLButtonElement>('button')) {
      expect(getComputedStyle(action).borderStyle).toBe('none')
      // Only the selected action paints a background.
      expect(
        getComputedStyle(action).backgroundColor === 'rgba(0, 0, 0, 0)',
      ).toBe(!action.hasAttribute('data-tsd-selected'))
    }

    expect(plugins).toHaveAttribute('data-tsd-selected', 'true')
    expect(
      document.querySelector('[data-testid="plugins-strip"]'),
    ).not.toBeNull()
    seo.click()
    expect(seo).toHaveAttribute('data-tsd-selected', 'true')
    expect(plugins).not.toHaveAttribute('data-tsd-selected')
    expect(document.querySelector('[data-testid="plugins-strip"]')).toBeNull()
    settings.click()
    expect(settings).toHaveAttribute('data-tsd-selected', 'true')
    expect(seo).not.toHaveAttribute('data-tsd-selected')
    expect(document.querySelector('[data-testid="plugins-strip"]')).toBeNull()
  })

  it('promotes Marketplace to the main nav and uses the approved cogs settings icon', () => {
    mountWorkbench([plugin('one')])
    const header = document.querySelector<HTMLElement>(
      '[data-testid="workbench-header"]',
    )!
    const destinations = header.querySelector<HTMLElement>(
      '[data-testid="workbench-destinations"]',
    )!
    const marketplace = [
      ...destinations.querySelectorAll<HTMLButtonElement>('button'),
    ].find((button) => button.textContent.trim() === 'Marketplace')!
    const plugins = [
      ...destinations.querySelectorAll<HTMLButtonElement>('button'),
    ].find((button) => button.textContent.trim() === 'Plugins')!
    const strip = document.querySelector<HTMLElement>(
      '[data-testid="plugins-strip"]',
    )!
    const activePluginsBefore = localStorage.getItem(TANSTACK_DEVTOOLS_STATE)

    expect(marketplace).toBeInTheDocument()
    expect(
      [...strip.querySelectorAll('button')].some(
        (button) => button.textContent.trim() === 'Marketplace',
      ),
    ).toBe(false)
    marketplace.click()
    expect(marketplace).toHaveAttribute('aria-current', 'page')
    expect(marketplace).toHaveAttribute('data-tsd-selected', 'true')
    expect(plugins).not.toHaveAttribute('data-tsd-selected')
    expect(getComputedStyle(marketplace).backgroundColor).not.toBe(
      'rgba(0, 0, 0, 0)',
    )
    expect(document.querySelector('[data-testid="plugins-strip"]')).toBeNull()
    expect(
      document.querySelector('[data-testid="plugin-marketplace"]'),
    ).toBeInTheDocument()
    expect(localStorage.getItem(TANSTACK_DEVTOOLS_STATE)).toBe(
      activePluginsBefore,
    )
    expect(events).not.toContain('destroy:one')

    const settings = header.querySelector<HTMLButtonElement>(
      'button[aria-label="Settings"]',
    )!
    expect(settings).toHaveAttribute('title', 'Settings')
    expect(settings).toHaveAttribute('data-icon', 'cogs')
    expect(settings.querySelector('svg')).not.toBeNull()

    plugins.click()
    expect(
      document.querySelector('[data-testid="plugins-strip"]'),
    ).not.toBeNull()
    expect(document.querySelector('[data-plugin-mount]')).not.toBeNull()
    expect(events).not.toContain('destroy:one')
  })

  it('connects the active destination to the strip and preserves header edge geometry', () => {
    mountWorkbench([plugin('one')], { theme: 'dark' })
    const header = document.querySelector<HTMLElement>(
      '[data-testid="workbench-header"]',
    )!
    const plugins = [
      ...header.querySelectorAll<HTMLButtonElement>('button'),
    ].find((button) => button.textContent.trim() === 'Plugins')!
    const seo = [...header.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent.trim() === 'SEO',
    )!
    const marketplace = [
      ...header.querySelectorAll<HTMLButtonElement>('button'),
    ].find((button) => button.textContent.trim() === 'Marketplace')!
    const actions = [
      'Settings',
      'Detach TanStack Devtools',
      'Close TanStack Devtools',
    ].map((label) =>
      header.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`),
    )
    const strip = document.querySelector<HTMLElement>(
      '[data-testid="plugins-strip"]',
    )!
    const logo = header.querySelector<HTMLElement>(
      '[data-testid="workbench-logo"]',
    )!
    const destinations = header.querySelector<HTMLElement>(
      '[data-testid="workbench-destinations"]',
    )!

    // No trailing gutter: the action icons run all the way to the panel edge.
    expect(getComputedStyle(header).paddingRight).toBe('0px')
    expect(getComputedStyle(destinations).display).toBe('inline-flex')
    expect(Number.parseFloat(getComputedStyle(destinations).gap)).toBe(0)
    expect(plugins.parentElement).toBe(destinations)
    expect(marketplace.parentElement).toBe(destinations)
    expect(seo.parentElement).toBe(destinations)
    for (const destination of [plugins, marketplace, seo]) {
      expect(getComputedStyle(destination).paddingInline).toBe('10px')
    }
    for (const action of actions) {
      expect(action).not.toBeNull()
      expect(getComputedStyle(action!).width).toBe('36px')
      expect(getComputedStyle(action!).height).toBe('36px')
    }
    // The active destination is a pressed chip sitting on the brand band — a
    // translucent overlay, so it reads as raised rather than painting the
    // strip's own color.
    expect(getComputedStyle(plugins).backgroundColor).not.toBe(
      'rgba(0, 0, 0, 0)',
    )
    expect(getComputedStyle(plugins).backgroundColor).not.toBe(
      getComputedStyle(strip).backgroundColor,
    )
    expect(getComputedStyle(seo).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    expect(getComputedStyle(logo).filter).not.toBe('none')
    const stripClass = [...strip.classList][0]!
    const headerClass = [...header.classList][0]!
    expect(
      authoredStyleRules().some(
        (rule) =>
          rule.selector.includes(`.${headerClass} button:hover`) &&
          /:not\(\[data-tsd-selected=["']true["']\]\)/.test(rule.selector),
      ),
    ).toBe(true)
    expect(
      authoredStyleRules().some(
        (rule) =>
          rule.selector.includes(`.${stripClass}`) &&
          new RegExp(`height:\\s*${PLUGINS_STRIP_HEIGHT}px`, 'i').test(
            rule.cssText,
          ) &&
          /padding-block:\s*6px/i.test(rule.cssText) &&
          // The strip runs on the one workbench gutter, like the header and
          // every destination's content.
          new RegExp(`padding-inline-end:\\s*${WORKBENCH_GUTTER}px`, 'i').test(
            rule.cssText,
          ) &&
          new RegExp(
            `scroll-padding-inline-end:\\s*${WORKBENCH_GUTTER}px`,
            'i',
          ).test(rule.cssText),
      ),
    ).toBe(true)
    expect(
      authoredStyleRules().some(
        (rule) =>
          rule.conditions.some((condition) =>
            /max-width:\s*361px/i.test(condition),
          ) &&
          rule.selector.includes(`.${plugins.className}`) &&
          /padding-inline:\s*4px/i.test(rule.cssText),
      ),
    ).toBe(true)
  })

  it('reveals the resize line immediately and keeps trigger hover free of image outlines', () => {
    mountWorkbench([plugin('one')])
    const resize = document.querySelector<HTMLElement>(
      '[data-tsd-separator="resize"]',
    )!
    const resizeClass = [...resize.classList][0]!
    const trigger = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Open TanStack Devtools"]',
    )!
    const triggerClasses = [...trigger.classList]
    const rules = authoredStyleRules()

    expect(getComputedStyle(resize).height).toBe('5px')
    // The line has no focus outline of its own — hover and focus paint the bar
    // itself, which is what reveals it.
    expect(
      rules.some(
        (rule) =>
          rule.selector.includes(`.${resizeClass}:focus-visible`) &&
          /outline:/i.test(rule.cssText),
      ),
    ).toBe(false)
    expect(
      rules.some(
        (rule) =>
          rule.selector === `.${resizeClass}` &&
          /background-color:\s*transparent/i.test(rule.cssText),
      ),
    ).toBe(true)
    for (const state of [':hover', ':focus-visible']) {
      expect(
        rules.some(
          (rule) =>
            rule.selector.includes(`.${resizeClass}${state}`) &&
            /background-color:/i.test(rule.cssText) &&
            !/transparent/i.test(rule.cssText),
        ),
      ).toBe(true)
    }
    expect(
      rules.some(
        (rule) =>
          triggerClasses.some((className) =>
            rule.selector.includes(`.${className}:focus-visible`),
          ) && /outline:/i.test(rule.cssText),
      ),
    ).toBe(true)
    expect(
      rules.some(
        (rule) =>
          triggerClasses.some((className) =>
            rule.selector.includes(`.${className} > img:hover`),
          ) && /outline:/i.test(rule.cssText),
      ),
    ).toBe(false)
  })

  it('adds the strip grid row only while the Plugins destination renders it', () => {
    mountWorkbench([plugin('one')])
    const panel = document.querySelector<HTMLElement>(
      '[data-testid="tanstack-devtools-content-panel"]',
    )!
    const panelClass = [...panel.classList][0]!
    const panelRules = authoredStyleRules().filter((rule) =>
      rule.selector.includes(`.${panelClass}`),
    )
    const baseRule = panelRules.find(
      (rule) =>
        !rule.selector.includes(':has(') &&
        /grid-template-rows/i.test(rule.cssText),
    )!
    const stripRule = panelRules.find(
      (rule) =>
        rule.selector.includes(':has(') &&
        /grid-template-rows/i.test(rule.cssText),
    )!

    expect(baseRule.cssText).toMatch(
      /grid-template-rows:\s*36px\s+minmax\(0,\s*1fr\)/i,
    )
    // The strip row is auto-sized so the strip's own animated height drives it —
    // a fixed 44px row would snap instead of sliding.
    expect(stripRule.cssText).toMatch(
      /grid-template-rows:\s*36px\s+auto\s+minmax\(0,\s*1fr\)/i,
    )
  })

  it('keeps a focused plugin title visible in the horizontal strip', () => {
    const scrollIntoView = vi.fn<HTMLElement['scrollIntoView']>()
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    })
    try {
      mountWorkbench(['one', 'two', 'three', 'four'].map(plugin))
      const title = document.querySelector<HTMLButtonElement>(
        '[aria-labelledby="plugin-title-container-four"]',
      )!
      title.focus()
      expect(scrollIntoView).toHaveBeenCalledWith({
        block: 'nearest',
        inline: 'nearest',
      })
    } finally {
      delete (HTMLElement.prototype as { scrollIntoView?: unknown })
        .scrollIntoView
    }
  })

  it('makes each mounted plugin pane independently vertically scrollable', () => {
    mountWorkbench([plugin('one')])
    const workspace = document.querySelector<HTMLElement>(
      '[data-testid="plugins-workspace"]',
    )!
    const pane = document.querySelector<HTMLElement>('[data-plugin-mount]')!
    // The workspace carries its constraint in a class now, not inline, because
    // the inline styles on it are the pane offsets computed from the layout.
    expect(getComputedStyle(workspace).height).toBe('100%')
    expect(getComputedStyle(workspace).minHeight).toBe('0')
    expect(getComputedStyle(workspace).overflow).toBe('hidden')
    expect(getComputedStyle(pane).overflowY).toBe('auto')
    // Each pane is placed absolutely so it never changes parent, which is what
    // keeps an iframe plugin from reloading when the layout changes.
    expect(getComputedStyle(pane).position).toBe('absolute')
    expect(pane.parentElement).toBe(workspace)
  })

  it('insets plugin tabs and panes as one rounded card with a shared gutter', () => {
    mountWorkbench([plugin('one')])
    const tabs = document.querySelector<HTMLElement>('[data-tsd-group-tabs]')!
    const pane = document.querySelector<HTMLElement>('[data-plugin-mount]')!
    expect(tabs.style.left).toBe(pane.style.left)
    expect(tabs.style.width).toBe(pane.style.width)
    expect(Number.parseFloat(tabs.style.left)).toBeGreaterThan(0)
    expect(Number.parseFloat(pane.style.top)).toBeGreaterThan(
      Number.parseFloat(tabs.style.top),
    )
    expect(getComputedStyle(pane).borderBottomLeftRadius).not.toBe('0px')
    expect(getComputedStyle(tabs).borderTopLeftRadius).not.toBe('0px')
  })

  it('keeps pane sizing on the core mount frame without clamping plugin-owned descendants', () => {
    const owned = plugin('owned-layout')
    owned.render = (mount) => {
      const child = document.createElement('section')
      child.dataset.pluginOwnedLayout = 'true'
      child.style.display = 'inline-block'
      mount.append(child)
    }
    mountWorkbench([owned])

    const pane = document.querySelector<HTMLElement>('[data-plugin-mount]')!
    const child = pane.querySelector<HTMLElement>('[data-plugin-owned-layout]')!
    const paneClass = pane.className.split(/\s+/).find(Boolean)!
    const descendantRules = authoredStyleRules().filter(
      (rule) =>
        rule.selector.includes(`.${paneClass}`) && rule.selector.includes('>'),
    )

    expect(getComputedStyle(pane).overflowY).toBe('auto')
    expect(child).toHaveStyle({ display: 'inline-block' })
    expect(getComputedStyle(child).width).not.toBe('100%')
    expect(getComputedStyle(child).height).not.toBe('100%')
    expect(descendantRules).toStrictEqual([])
  })

  it('constrains Settings to the workspace row so its panel can scroll', () => {
    mountWorkbench([plugin('one')])
    click('Settings')
    const workspace = document.querySelector<HTMLElement>(
      '[data-testid="settings-workspace"]',
    )!
    expect(workspace).toHaveStyle({ height: '100%' })
    expect(workspace).toHaveStyle({ minHeight: '0px' })
    expect(getComputedStyle(workspace.firstElementChild!).overflowY).toBe(
      'auto',
    )
  })

  it('keeps Marketplace search and settings in one shrinkable control row', () => {
    mountWorkbench([plugin('one')])
    click('Marketplace')
    const controls = document.querySelector<HTMLElement>(
      '[data-testid="marketplace-controls"]',
    )!
    const searchWrapper = document.querySelector<HTMLInputElement>(
      'input[aria-label="Search plugins"]',
    )!.parentElement!
    expect(controls).not.toBeNull()
    expect(getComputedStyle(controls).minWidth).toBe('0')
    expect(getComputedStyle(controls).width).toBe('100%')
    expect(getComputedStyle(searchWrapper).flexShrink).toBe('1')
  })

  it('constrains Marketplace to the workspace row so its catalog can scroll', () => {
    mountWorkbench([plugin('one')])
    click('Marketplace')
    const workspace = document.querySelector<HTMLElement>(
      '[data-testid="plugin-marketplace"]',
    )!
    // Marketplace carries the constraint in its class rather than inline.
    expect(getComputedStyle(workspace).height).toBe('100%')
    expect(getComputedStyle(workspace).minHeight).toBe('0')
    expect(getComputedStyle(workspace).overflow).toBe('hidden')
    expect(getComputedStyle(workspace.firstElementChild!).overflowY).toBe(
      'auto',
    )
  })

  it.each(['light', 'dark'] as const)(
    'keeps the Marketplace feature banner separated from its cards by the semantic section gap in %s mode',
    (theme) => {
      const host = document.body.appendChild(document.createElement('div'))
      disposers.push(
        render(
          () =>
            createComponent(DevtoolsProvider, {
              plugins: [],
              config: {
                defaultOpen: true,
                theme,
              } as TanStackDevtoolsConfig,
              get children() {
                return createComponent(PluginSectionComponent, {
                  section: {
                    id: 'featured',
                    displayName: 'Featured',
                    cards: [],
                  },
                  isCollapsed: () => false,
                  onToggleCollapse: vi.fn<() => void>(),
                  onCardAction: vi.fn<() => void>(),
                })
              },
            }),
          host,
        ),
      )

      const title = [...document.querySelectorAll('h4')].find((heading) =>
        heading.textContent.includes('Want to be featured here?'),
      )!
      const banner = title.parentElement!.parentElement as HTMLElement
      const cards = banner.nextElementSibling as HTMLElement
      const content = banner.parentElement as HTMLElement

      expect(cards).not.toBeNull()
      expect(getComputedStyle(content).display).toBe('flex')
      expect(getComputedStyle(content).flexDirection).toBe('column')
      expect(getComputedStyle(content).gap).toBe(
        resolveSemanticTheme(theme).gap.sectionLarge,
      )
      expect(getComputedStyle(banner).marginTop).toBe('0px')
    },
  )

  it('preserves destination transitions without destroying or detaching panes', () => {
    mountWorkbench(['one', 'two', 'three'].map(plugin))
    for (const name of ['Plugin one', 'Plugin two', 'Plugin three']) click(name)
    const paneIds = () =>
      [...document.querySelectorAll('[id^="plugin-container-"]')].map(
        (node) => node.id,
      )
    // Sorted by plugin id, not by layout position. Panes are placed absolutely so
    // their document order has no visual effect, and keeping it stable is what
    // stops `For` re-inserting a node — which would reload an iframe plugin.
    expect(paneIds()).toStrictEqual([
      'plugin-container-one',
      'plugin-container-three',
      'plugin-container-two',
    ])
    // Three panes in one row means two gutters between them.
    expect(
      document.querySelectorAll('[data-tsd-separator="plugin-pane"]'),
    ).toHaveLength(2)

    const paneOne = document.querySelector('#plugin-container-one')!
    for (const destination of ['SEO', 'Settings', 'Marketplace', 'Plugins']) {
      click(destination)
      expect(
        [...document.querySelectorAll<HTMLButtonElement>('button')].find(
          (button) =>
            button.getAttribute('aria-label') === destination ||
            button.textContent.trim() === destination,
        ),
      ).toHaveAttribute('data-tsd-selected', 'true')
      // The workspace outlives the navigation, so the very same node is still
      // there. Detaching it would reload an iframe plugin.
      expect(document.querySelector('#plugin-container-one')).toBe(paneOne)
      expect(events).not.toContain('destroy:one')
    }

    // Rearranging must leave the DOM sequence alone, for the same reason.
    const orderBefore = paneIds()
    document
      .querySelector<HTMLButtonElement>('[data-testid="plugin-tab-three"]')!
      .focus()
    document
      .querySelector<HTMLButtonElement>('[data-testid="plugin-tab-three"]')!
      .dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
      )
    document
      .querySelector<HTMLButtonElement>('[data-testid="plugin-tab-three"]')!
      .dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }),
      )
    document
      .querySelector<HTMLButtonElement>('[data-testid="plugin-tab-three"]')!
      .dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
      )
    expect(paneIds()).toStrictEqual(orderBefore)
    expect(document.querySelector('#plugin-container-one')).toBe(paneOne)

    closePane('two')
    expect(events).toContain('destroy:two')
    expect(
      document.querySelector('#plugin-container-two'),
    ).not.toBeInTheDocument()
    // Exactly once, however the pane was closed.
    expect(events.filter((event) => event === 'destroy:two')).toHaveLength(1)
    // Closing it hands the plugin back to the strip, which is where it is
    // reopened from.
    expect(
      [...document.querySelectorAll('[data-plugin-title-control]')].some(
        (entry) => entry.textContent.trim() === 'Plugin two',
      ),
    ).toBe(true)
  })

  it('closes and destroys an open plugin that is removed from the plugin list', () => {
    let setPlugins!: (plugins: Array<TanStackDevtoolsPlugin>) => void
    const one = plugin('one')
    const attachedOnDestroy: Array<boolean> = []
    one.destroy = (pluginId) => {
      events.push(`destroy:${pluginId}`)
      attachedOnDestroy.push(
        document.querySelector('#plugin-container-one') !== null,
      )
    }
    mountWorkbench([one, plugin('two')], {}, (setter) => {
      setPlugins = setter
    })
    click('Plugin one')
    click('Plugin two')
    const paneTwo = document.querySelector('#plugin-container-two')
    expect(document.querySelector('#plugin-container-one')).not.toBeNull()

    setPlugins([plugin('two')])
    flush()

    expect(events.filter((event) => event === 'destroy:one')).toHaveLength(1)
    // Torn down like a closed pane: the plugin can still tidy its own DOM.
    expect(attachedOnDestroy).toStrictEqual([true])
    expect(
      document.querySelector('#plugin-container-one'),
    ).not.toBeInTheDocument()
    expect(document.querySelector('[data-testid="plugin-tab-one"]')).toBeNull()
    expect(
      flattenTabs(
        JSON.parse(localStorage.getItem(TANSTACK_DEVTOOLS_STATE)!).layout,
      ),
    ).toStrictEqual(['two'])
    // The plugin that stays keeps its pane.
    expect(document.querySelector('#plugin-container-two')).toBe(paneTwo)
    expect(events).not.toContain('destroy:two')
  })

  it('does not drop a plugin back into the layout after it is removed mid-drag', () => {
    vi.useFakeTimers()
    // jsdom has no layout engine: give the workspace a box so the drop resolves
    // to the surviving pane instead of to nothing.
    const nativeRect = HTMLElement.prototype.getBoundingClientRect
    const box = { width: 1600, height: 400 }
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.getAttribute('data-testid') === 'plugins-workspace') {
          return {
            x: 0,
            y: 0,
            top: 0,
            right: box.width,
            bottom: box.height,
            left: 0,
            width: box.width,
            height: box.height,
            toJSON: () => ({}),
          }
        }
        return nativeRect.call(this)
      },
    )
    let setPlugins!: (plugins: Array<TanStackDevtoolsPlugin>) => void
    mountWorkbench([plugin('one'), plugin('two')], {}, (setter) => {
      setPlugins = setter
    })
    click('Plugin one')
    click('Plugin two')
    flush()

    const tab = document.querySelector<HTMLElement>(
      '[data-testid="plugin-tab-one"]',
    )!
    tab.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        clientX: 1200,
        clientY: 200,
      }),
    )
    vi.advanceTimersByTime(500)
    flush()

    setPlugins([plugin('two')])
    flush()
    document.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        clientX: 1200,
        clientY: 200,
      }),
    )
    flush()

    expect(document.querySelector('#plugin-container-one')).toBeNull()
    expect(document.querySelector('[data-testid="plugin-tab-one"]')).toBeNull()
    expect(
      flattenTabs(
        JSON.parse(localStorage.getItem(TANSTACK_DEVTOOLS_STATE)!).layout,
      ),
    ).toStrictEqual(['two'])
  })

  it('refuses to open more than MAX_ACTIVE_PLUGINS without destroying any', () => {
    const ids = Array.from(
      { length: MAX_ACTIVE_PLUGINS + 1 },
      (_, index) => `p${index}`,
    )
    mountWorkbench(ids.map(plugin))
    for (const id of ids) click(`Plugin ${id}`)
    expect(document.querySelectorAll('[id^="plugin-container-"]')).toHaveLength(
      MAX_ACTIVE_PLUGINS,
    )
    const overflow = ids[MAX_ACTIVE_PLUGINS]!
    expect(
      document.querySelector(`#plugin-container-${overflow}`),
    ).not.toBeInTheDocument()
    // Being over the cap must not tear anything down.
    expect(
      events.filter((event) => event.startsWith('destroy:')),
    ).toStrictEqual([])
  })

  it.each([
    {
      plugins: [],
      message: 'Discover and install devtools',
    },
    {
      plugins: [plugin('one'), plugin('two')],
      message: 'No plugin open',
    },
  ])('renders the registered-plugin zero state', ({ plugins, message }) => {
    mountWorkbench(plugins)
    expect(document.body).toHaveTextContent(message)
  })

  it('does not offer Browse Marketplace without registered plugins', () => {
    mountWorkbench([])
    expect(
      [...document.querySelectorAll('button,[role="button"]')].some(
        (node) => node.textContent.trim() === 'Browse Marketplace',
      ),
    ).toBe(false)
  })

  it('auto-activates one registered plugin and preserves its destroy lifecycle', () => {
    mountWorkbench([plugin('one')])
    expect(
      flattenTabs(
        JSON.parse(localStorage.getItem(TANSTACK_DEVTOOLS_STATE)!).layout,
      ),
    ).toStrictEqual(['one'])
    expect(
      events.filter((event) => event.startsWith('render:one:')),
    ).toHaveLength(1)
    closePane('one')
    expect(
      flattenTabs(
        JSON.parse(localStorage.getItem(TANSTACK_DEVTOOLS_STATE)!).layout,
      ),
    ).toStrictEqual([])
    expect(events.filter((event) => event === 'destroy:one')).toHaveLength(1)
  })

  it('preserves live callback targets, exact IDs, and activation render order', () => {
    mountWorkbench([plugin('one'), plugin('two')])
    expect(
      document.querySelector('#plugin-title-container-one'),
    ).toHaveTextContent('Plugin one')
    click('Plugin one')
    click('Plugin two')
    expect(
      events
        .filter((event) => event.startsWith('render:'))
        .map((event) => event.split(':')[1]),
    ).toStrictEqual(['one', 'one', 'two'])
  })

  it('isolates a throwing pane cleanup and removes the entire workbench', () => {
    const error = new Error('pane cleanup failed')
    const report = vi.spyOn(console, 'error').mockImplementation(() => {})
    const host = mountWorkbench([
      {
        ...plugin('one'),
        destroy: () => {
          throw error
        },
      },
      plugin('two'),
    ])
    click('Plugin one')
    click('Plugin two')
    expect(document.querySelectorAll('[data-plugin-mount]')).toHaveLength(2)

    const dispose = disposers.pop()!
    expect(dispose).not.toThrow()
    expect(report).toHaveBeenCalledWith(expect.stringContaining('one'), error)
    expect(events.filter((event) => event === 'destroy:two')).toHaveLength(1)
    expect(document.querySelector('[data-plugin-mount]')).toBeNull()
    expect(host).toBeEmptyDOMElement()
  })

  it('isolates a throwing title cleanup during shutdown', () => {
    const error = new Error('title cleanup failed')
    const report = vi.spyOn(console, 'error').mockImplementation(() => {})
    mountWorkbench([
      plugin('one'),
      {
        ...plugin('two'),
        destroyTitle: () => {
          throw error
        },
      },
    ])
    expect(document.querySelector('#plugin-title-container-two')).not.toBeNull()
    const dispose = disposers.pop()!
    expect(dispose).not.toThrow()
    expect(report).toHaveBeenCalledWith(expect.stringContaining('two'), error)
    expect(document.querySelector('#plugin-title-container-two')).toBeNull()
  })

  it('retires only the removed heading when a plugin opens', () => {
    const destroyTitle = vi.fn<(heading: HTMLHeadingElement) => void>()
    mountWorkbench(
      [plugin('one'), plugin('two')].map((entry) => ({
        ...entry,
        destroyTitle,
      })),
    )
    const heading = document.querySelector('#plugin-title-container-one')!
    expect(destroyTitle).not.toHaveBeenCalled()
    click('Plugin one')
    expect(heading.isConnected).toBe(false)
    expect(destroyTitle).toHaveBeenCalledExactlyOnceWith(heading)
  })

  it('styles string title controls semantically while isolating callback title resets', () => {
    const stringTitle: TanStackDevtoolsPlugin = {
      id: 'string',
      name: 'String title',
      render: () => {},
    }
    const callbackTitle = plugin('callback')
    mountWorkbench([stringTitle, callbackTitle], { theme: 'dark' })

    const stringControl = document.querySelector<HTMLElement>(
      '[data-plugin-title-control][aria-labelledby="plugin-title-container-string"]',
    )!
    const callbackHeading = document.querySelector<HTMLElement>(
      '#plugin-title-container-callback',
    )!
    const stringHeading = document.querySelector<HTMLElement>(
      '#plugin-title-container-string',
    )!

    expect(document.documentElement.dataset.tanstackDevtoolsTheme).toBe('dark')
    // Not clicked: a strip entry only exists while its plugin is closed, so
    // clicking it removes the very element under test. The semantic styling is
    // the point here, not a selected state the strip no longer has.
    expect(stringControl.className).not.toBe('')
    expect(stringHeading).not.toHaveAttribute('style')
    expect(callbackHeading).toHaveStyle({ all: 'initial' })
    // The reset also drops the theme color the control sets, so the heading takes
    // it back after the reset. jsdom does not resolve `all`, so this checks the
    // declarations and `plugin-titles.spec.ts` checks the color on screen.
    expect(callbackHeading).toHaveAttribute(
      // oxlint-disable-next-line jest-dom/prefer-to-have-style -- 'toHaveStyle' compares computed styles, which are the same with and without the color here
      'style',
      'all: initial; color: inherit;',
    )
    expect(
      authoredStyleRules().some(
        (rule) =>
          rule.selector.includes(`.${stringControl.className}`) &&
          /:hover/.test(rule.selector) &&
          /background/.test(rule.cssText),
      ),
    ).toBe(true)
    expect(
      authoredStyleRules().some(
        (rule) =>
          rule.selector.includes(`.${stringControl.className}`) &&
          /:focus-visible/.test(rule.selector) &&
          /outline:\s*2px/.test(rule.cssText),
      ),
    ).toBe(true)
  })

  it('moves among Marketplace and core destinations without plugin destruction', () => {
    mountWorkbench([plugin('one')])
    const activeBefore = flattenTabs(
      JSON.parse(localStorage.getItem(TANSTACK_DEVTOOLS_STATE)!).layout,
    )
    expect(activeBefore).toStrictEqual(['one'])
    click('Marketplace')
    expect(
      document.querySelector('[data-testid="plugin-marketplace"]'),
    ).toBeInTheDocument()
    expect(
      flattenTabs(
        JSON.parse(localStorage.getItem(TANSTACK_DEVTOOLS_STATE)!).layout,
      ),
    ).toStrictEqual(activeBefore)
    click('Settings')
    click('Plugins')
    expect(
      document.querySelector('[data-testid="plugin-marketplace"]'),
    ).not.toBeInTheDocument()
    expect(events).not.toContain('destroy:one')
  })

  it('preserves active IDs across Close, Escape, theme change, and reopen render effects', () => {
    mountWorkbench([plugin('one')])
    click('Close TanStack Devtools')
    click('Open TanStack Devtools')
    click('Settings')
    expect(
      document.querySelector('button[aria-label="Settings"]'),
    ).toHaveAttribute('data-tsd-selected', 'true')
    expect(
      document.querySelector('[data-testid="settings-workspace"]'),
    ).toBeInTheDocument()
    const themeLabel = [...document.querySelectorAll('label')].find(
      (label) => label.textContent.trim() === 'Theme',
    )!
    const theme = document.getElementById(
      themeLabel.htmlFor,
    ) as HTMLSelectElement
    theme.value = 'dark'
    theme.dispatchEvent(new Event('change', { bubbles: true }))
    click('Plugins')
    expect(events).toContain('render:one:dark:true')
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
    expect(
      flattenTabs(
        JSON.parse(localStorage.getItem(TANSTACK_DEVTOOLS_STATE)!).layout,
      ),
    ).toStrictEqual(['one'])
    expect(events).toContain('render:one:dark:false')
    expect(events).not.toContain('destroy:one')
  })

  it('renders a plugin again with visible false when another tab of its group is shown', () => {
    localStorage.setItem(
      TANSTACK_DEVTOOLS_STATE,
      JSON.stringify({
        activeTab: 'plugins',
        activePlugins: ['one', 'two'],
        layout: { kind: 'group', id: 'g0', tabs: ['one', 'two'], active: 0 },
        height: 400,
        persistOpen: true,
      }),
    )
    const renders: Array<string> = []
    const tracked = (id: string): TanStackDevtoolsPlugin => ({
      ...plugin(id),
      render: (mount, props) => {
        renders.push(`${id}:${props.visible}:${props.devtoolsOpen}`)
        mount.textContent = id
      },
    })
    mountWorkbench([tracked('one'), tracked('two')])
    expect(renders).toStrictEqual(['one:true:true', 'two:false:true'])

    renders.length = 0
    document
      .querySelector<HTMLButtonElement>('[data-testid="plugin-tab-two"]')!
      .click()
    expect(renders).toStrictEqual(['one:false:true', 'two:true:true'])

    // Closing devtools leaves the shown tab as it is.
    renders.length = 0
    click('Close TanStack Devtools')
    expect(renders).toStrictEqual(['one:false:false', 'two:true:false'])
  })

  it('renders plugins again with visible false while another destination is shown', () => {
    localStorage.setItem(
      TANSTACK_DEVTOOLS_STATE,
      JSON.stringify({
        activeTab: 'plugins',
        activePlugins: ['one', 'two'],
        layout: { kind: 'group', id: 'g0', tabs: ['one', 'two'], active: 0 },
        height: 400,
        persistOpen: true,
      }),
    )
    const renders: Array<string> = []
    const tracked = (id: string): TanStackDevtoolsPlugin => ({
      ...plugin(id),
      render: (mount, props) => {
        renders.push(`${id}:${props.visible}:${props.devtoolsOpen}`)
        mount.textContent = id
      },
    })
    mountWorkbench([tracked('one'), tracked('two')])

    // The workspace stays mounted behind another destination, so its plugins
    // are told they are out of sight rather than destroyed.
    for (const destination of ['SEO', 'Settings', 'Marketplace']) {
      renders.length = 0
      click(destination)
      expect(renders).toStrictEqual(['one:false:true', 'two:false:true'])

      renders.length = 0
      click('Plugins')
      expect(renders).toStrictEqual(['one:true:true', 'two:false:true'])
    }
  })

  it('does not render plugins again when moving between other destinations', () => {
    const renders: Array<string> = []
    const tracked = (id: string): TanStackDevtoolsPlugin => ({
      ...plugin(id),
      render: (mount, props) => {
        renders.push(`${id}:${props.visible}`)
        mount.textContent = id
      },
    })
    mountWorkbench([tracked('one'), tracked('two')])
    click('Plugin one')
    click('Settings')
    expect(renders.at(-1)).toBe('one:false')

    // The workspace stays hidden, so `visible` does not change.
    renders.length = 0
    click('SEO')
    click('Marketplace')
    click('Settings')
    expect(renders).toStrictEqual([])
  })

  it('renders every pane of a split with visible false while another destination is shown', () => {
    const renders: Array<string> = []
    const tracked = (id: string): TanStackDevtoolsPlugin => ({
      ...plugin(id),
      render: (mount, props) => {
        renders.push(`${id}:${props.visible}`)
        mount.textContent = id
      },
    })
    mountWorkbench([tracked('one'), tracked('two')])
    click('Plugin one')
    click('Plugin two')
    expect(
      JSON.parse(localStorage.getItem(TANSTACK_DEVTOOLS_STATE)!).layout.kind,
    ).toBe('split')

    renders.length = 0
    click('Settings')
    expect(renders).toStrictEqual(['one:false', 'two:false'])

    renders.length = 0
    click('Plugins')
    expect(renders).toStrictEqual(['one:true', 'two:true'])
  })

  it('does not render plugins again when a split is resized', () => {
    mountWorkbench([plugin('one'), plugin('two')])
    click('Plugin one')
    click('Plugin two')
    const stored = () =>
      JSON.parse(localStorage.getItem(TANSTACK_DEVTOOLS_STATE)!).layout
    expect(stored().kind).toBe('split')
    const sizesBefore = stored().sizes

    events.length = 0
    document
      .querySelector<HTMLElement>('[data-testid="plugin-splitter"]')!
      .dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
      )
    expect(stored().sizes).not.toStrictEqual(sizesBefore)
    expect(events).toStrictEqual([])
  })

  it('gives three active plugins equal shares and a draggable gutter between each', () => {
    mountWorkbench(['one', 'two', 'three'].map(plugin))
    for (const name of ['Plugin one', 'Plugin two', 'Plugin three']) click(name)
    const panes = [
      ...document.querySelectorAll<HTMLElement>('[data-plugin-mount]'),
    ]
    expect(panes).toHaveLength(3)
    // Panes are positioned from the layout tree, not by flex, so they never
    // change parent when the arrangement changes.
    for (const pane of panes) {
      expect(pane).toHaveStyle({ position: 'absolute' })
    }
    // Equal shares: read the tree rather than the rects, because jsdom has no
    // layout engine and every rect would measure zero.
    const stored = JSON.parse(localStorage.getItem(TANSTACK_DEVTOOLS_STATE)!)
    expect(stored.layout.kind).toBe('split')
    expect(stored.layout.dir).toBe('row')
    expect(stored.layout.sizes).toHaveLength(3)
    for (const size of stored.layout.sizes) {
      expect(size).toBeCloseTo(1 / 3, 6)
    }
    const separators = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-tsd-separator="plugin-pane"]',
      ),
    ]
    expect(separators).toHaveLength(2)
    // Each gutter is operable, unlike the decorative rules it replaces.
    for (const separator of separators) {
      expect(separator).toHaveAttribute('role', 'separator')
      expect(separator).toHaveAttribute('tabindex', '0')
      expect(separator).toHaveAttribute('aria-orientation', 'vertical')
      expect(getComputedStyle(separator).backgroundColor).toBe(
        'rgba(0, 0, 0, 0)',
      )
    }
  })

  it('moves an existing pane gutter when a third plugin opens', () => {
    const nativeRect = HTMLElement.prototype.getBoundingClientRect
    const box = { width: 1674, height: 400 }
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.getAttribute('data-testid') === 'plugins-workspace') {
          return {
            x: 0,
            y: 0,
            top: 0,
            right: box.width,
            bottom: box.height,
            left: 0,
            width: box.width,
            height: box.height,
            toJSON: () => ({}),
          }
        }
        return nativeRect.call(this)
      },
    )

    mountWorkbench(['one', 'two', 'three'].map(plugin))
    click('Plugin one')
    click('Plugin two')
    const first = document.querySelector<HTMLElement>(
      '[data-testid="plugin-splitter"]',
    )!
    const padded = box.width - PANE_CARD_INSET * 2
    expect(parseFloat(first.style.left)).toBeCloseTo(
      (padded - PLUGIN_SPLITTER_SIZE) / 2,
      5,
    )

    click('Plugin three')
    // Index keeps this node alive. Its box must follow the new 3-pane
    // geometry, not stay at the two-pane centre where the handle is then
    // sitting over the middle card and the real gutter has nothing to grab.
    expect(parseFloat(first.style.left)).toBeCloseTo(
      (padded - PLUGIN_SPLITTER_SIZE * 2) / 3,
      5,
    )
  })

  it('keeps callback title resets isolated from the semantic control wrapper', () => {
    const owned = plugin('owned')
    owned.name = (title) => {
      if (title.querySelector('[data-callback-title]')) return
      const child = document.createElement('span')
      child.dataset.callbackTitle = 'true'
      child.textContent = 'Owned title'
      title.append(child)
    }
    mountWorkbench([owned, plugin('other')])
    const title = document.querySelector<HTMLElement>(
      '#plugin-title-container-owned',
    )!
    const wrapper = title.closest<HTMLElement>('[data-plugin-title-control]')!
    expect(title).toHaveStyle({ all: 'initial' })
    expect(wrapper).not.toHaveStyle({ all: 'initial' })
    expect(wrapper.className).not.toBe('')
  })

  it('isolates a throwing plugin render so other panes keep rendering and it is retried', () => {
    const error = new Error('render boom')
    const report = vi.spyOn(console, 'error').mockImplementation(() => {})
    let attempts = 0
    let badMount: HTMLElement | undefined
    const bad = plugin('bad')
    bad.render = (mount) => {
      attempts++
      if (attempts === 1) throw error
      badMount = mount
      mount.textContent = 'bad'
    }
    mountWorkbench([bad, plugin('one'), plugin('two')])
    click('Plugin bad')
    expect(report).toHaveBeenCalledWith(expect.stringContaining('bad'), error)

    click('Plugin one')
    expect(events).toContain('render:one:light:true')
    // The failed plugin is rendered again on the next pass.
    expect(attempts).toBe(2)
    expect(badMount).toHaveTextContent('bad')

    closePane('one')
    expect(events).toContain('destroy:one')
    click('Plugin two')
    expect(events).toContain('render:two:light:true')
  })

  it('isolates a throwing plugin render from later plugins in the same pass', () => {
    const error = new Error('render boom')
    const report = vi.spyOn(console, 'error').mockImplementation(() => {})
    const bad = plugin('bad')
    bad.render = () => {
      throw error
    }
    // Both open on mount, so both render in the same pass with 'bad' first.
    expect(() =>
      mountWorkbench(
        [bad, plugin('one')].map((entry) => ({ ...entry, defaultOpen: true })),
      ),
    ).not.toThrow()
    expect(report).toHaveBeenCalledWith(expect.stringContaining('bad'), error)
    expect(events).toContain('render:one:light:true')
  })

  it('isolates a throwing plugin title callback and retries it on the next pass', () => {
    const error = new Error('name boom')
    const report = vi.spyOn(console, 'error').mockImplementation(() => {})
    let attempts = 0
    const bad = plugin('bad')
    bad.name = (heading) => {
      attempts++
      if (attempts === 1) throw error
      // Appends rather than replaces, so a fallback left in the heading would
      // still show.
      heading.append('Plugin bad')
    }
    // Two plugins, so neither auto-opens and both stay in the strip, which is
    // where a title callback runs.
    expect(() => mountWorkbench([bad, plugin('other')])).not.toThrow()
    expect(report).toHaveBeenCalledWith(expect.stringContaining('bad'), error)
    // The heading is the entry's only label, so the plugin id stands in.
    expect(
      document.querySelector('#plugin-title-container-bad'),
    ).toHaveTextContent(/^bad$/)
    expect(
      document.querySelector('#plugin-title-container-other'),
    ).toHaveTextContent('Plugin other')
    click('Close TanStack Devtools')
    expect(attempts).toBe(2)
    expect(
      document.querySelector('#plugin-title-container-bad'),
    ).toHaveTextContent(/^Plugin bad$/)
  })

  it('preserves the resize handle tab stop when the panel opens', () => {
    mountWorkbench([plugin('one')], { defaultOpen: false })
    const panel = document.querySelector<HTMLElement>(
      '[data-testid="tanstack-devtools-panel"]',
    )!
    const resizeHandle = panel.querySelector<HTMLElement>(
      '[data-testid="tsd-resize-handle"]',
    )!

    click('Open TanStack Devtools')
    flush()
    expect(resizeHandle.tabIndex).toBe(0)
    expect(panel).not.toHaveAttribute('inert')

    click('Close TanStack Devtools')
    flush()
    expect(panel).toHaveAttribute('inert')
    expect(resizeHandle.tabIndex).toBe(0)
  })
})
