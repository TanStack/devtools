import { createShortcut } from '@solid-primitives/keyboard'
import { Portal } from '@solidjs/web'
import { devtoolsEventClient } from '@tanstack/devtools-client'
import { ThemeContextProvider } from '@tanstack/devtools-ui'
import {
  Show,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
} from 'solid-js'
import { ContentPanel } from './components/content-panel'
import { MainPanel } from './components/main-panel'
import { PluginsStrip } from './components/plugins-strip'
import { SourceInspector } from './components/source-inspector'
import { TabContent } from './components/tab-content'
import { Trigger } from './components/trigger'
import { WorkbenchHeader } from './components/workbench-header'
import { createPiPWindow } from './context/pip-context'
import {
  createCollapsed,
  createDevtoolsSettings,
  createDevtoolsState,
  createHeight,
  createPersistOpen,
  createTheme,
} from './context/use-devtools-context'
import { createModalHost } from './hooks/use-modal-host'
import { PANEL_CLOSE_THRESHOLD } from './utils/constants'
import { getHotkeyPermutations } from './utils/hotkey'
import { TANSTACK_DEVTOOLS } from './utils/storage'

const themeDocumentOwners = new WeakMap<Document, Map<symbol, string>>()
const previousThemeAttributes = new WeakMap<Document, string | null>()

const setDocumentTheme = (document: Document, owner: symbol, theme: string) => {
  let owners = themeDocumentOwners.get(document)
  if (!owners) {
    owners = new Map()
    themeDocumentOwners.set(document, owners)
    previousThemeAttributes.set(
      document,
      document.documentElement.getAttribute('data-tanstack-devtools-theme'),
    )
  }
  owners.delete(owner)
  owners.set(owner, theme)
  document.documentElement.dataset.tanstackDevtoolsTheme = theme
}

const clearDocumentTheme = (document: Document, owner: symbol) => {
  const owners = themeDocumentOwners.get(document)
  if (!owners) return
  owners.delete(owner)
  const themes = [...owners.values()]
  const currentTheme = themes[themes.length - 1]
  if (currentTheme) {
    document.documentElement.dataset.tanstackDevtoolsTheme = currentTheme
    return
  }
  const previousTheme = previousThemeAttributes.get(document)
  if (previousTheme === null || previousTheme === undefined) {
    delete document.documentElement.dataset.tanstackDevtoolsTheme
  } else {
    document.documentElement.dataset.tanstackDevtoolsTheme = previousTheme
  }
  themeDocumentOwners.delete(document)
  previousThemeAttributes.delete(document)
}

/**
 * Renders the devtools shell: the trigger, the panel and the source inspector, rendered into
 * `document.body` or into the picture-in-picture window. It also handles the open hotkey and
 * Escape, and sets the theme attribute on the document. Needs `DevtoolsProvider` and `PiPProvider`
 * around it.
 * @returns The shell, which is empty when `hideInAutomation` applies.
 */
export default function DevTools() {
  const { settings } = createDevtoolsSettings()
  const { state } = createDevtoolsState()
  const { setHeight } = createHeight()
  const { persistOpen, setPersistOpen } = createPersistOpen()
  const [rootEl, setRootEl] = createSignal<HTMLDivElement>()
  // Follows the stored open state; local writes (toggle, resize) win until
  // `defaultOpen` or the persisted state changes.
  const defaultOpen = createMemo(() => settings().defaultOpen)
  const [isOpen, setIsOpen] = createSignal(() => defaultOpen() || persistOpen())
  const pip = createPiPWindow()
  let panelRef: HTMLDivElement | undefined
  const [isResizing, setIsResizing] = createSignal(false)
  const { isCollapsed } = createCollapsed()
  const [showMarketplace, setShowMarketplace] = createSignal(false)
  const themeOwner = Symbol('tanstack-devtools-theme')
  // Playwright, Cypress, and Selenium set navigator.webdriver.
  const hiddenInAutomation = () =>
    settings().hideInAutomation && navigator.webdriver

  const isPanelVisible = () =>
    pip().pipWindow !== null ||
    !settings().requireUrlFlag ||
    window.location.search.includes(settings().urlFlag)

  const updateHeight = (nextHeight: number) => {
    setHeight(nextHeight)
    setIsOpen(nextHeight >= PANEL_CLOSE_THRESHOLD)
  }

  const toggleOpen = () => {
    if (pip().pipWindow) return
    const newState = !isOpen()
    setIsOpen(newState)
    setPersistOpen(newState)
    devtoolsEventClient.emit('trigger-toggled', { isOpen: newState })
  }

  onCleanup(
    devtoolsEventClient.on('trigger-toggled', (event) => {
      if (pip().pipWindow) return
      const payload = event.payload
      if (payload.isOpen !== isOpen()) {
        setIsOpen(payload.isOpen)
        setPersistOpen(payload.isOpen)
      }
    }),
  )

  // Only the plugins and SEO destinations have a secondary strip. The collapse
  // tab folds that strip away and nothing else — the header, the panel height
  // and the destination content all stay exactly as they are — so it is not
  // rendered at all on Marketplace or Settings, where there is no strip.
  const showsPluginsStrip = () =>
    state().activeTab === 'plugins' && !showMarketplace()
  const showsSeoStrip = () => state().activeTab === 'seo' && !showMarketplace()
  const hasSubheader = () => showsPluginsStrip() || showsSeoStrip()

  const handleDragStart = (
    panelElement: HTMLDivElement | undefined,
    startEvent: MouseEvent,
  ) => {
    if (startEvent.button !== 0 || !panelElement) return
    startEvent.preventDefault()
    setIsResizing(true)
    const originalHeight = panelElement.getBoundingClientRect().height
    const startY = startEvent.clientY
    const previousUserSelect = document.body.style.userSelect
    document.body.style.userSelect = 'none'
    const run = (moveEvent: MouseEvent) => {
      moveEvent.preventDefault()
      const delta = startY - moveEvent.clientY
      const newHeight =
        settings().panelLocation === 'bottom'
          ? originalHeight + delta
          : originalHeight - delta
      updateHeight(newHeight)
    }
    const stop = () => {
      document.body.style.userSelect = previousUserSelect
      setIsResizing(false)
      document.removeEventListener('mousemove', run)
      document.removeEventListener('mouseup', stop)
    }
    document.addEventListener('mousemove', run)
    document.addEventListener('mouseup', stop)
  }

  const onEscape = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && isOpen() && !hiddenInAutomation())
      toggleOpen()
  }
  window.addEventListener('keydown', onEscape)
  onCleanup(() => window.removeEventListener('keydown', onEscape))
  createModalHost(
    () => settings().openAsModal && isPanelVisible(),
    rootEl,
    isOpen,
  )
  createEffect(rootEl, (element) => {
    if (element) {
      element.style.setProperty(
        '--tsrd-font-size',
        getComputedStyle(element).fontSize,
      )
    }
  })
  const isEditableTarget = (element: Element | null) => {
    if (!element || !(element instanceof HTMLElement)) return false
    if (element.isContentEditable) return true
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName)) return true
    return element.getAttribute('role') === 'textbox'
  }
  // A memo owns what it creates, so changing the hotkey disposes the old
  // shortcuts before registering the new ones.
  // oxlint-disable-next-line solid/reactivity
  createMemo(() => {
    for (const permutation of getHotkeyPermutations(settings().openHotkey)) {
      createShortcut(permutation, () => {
        if (!hiddenInAutomation() && !isEditableTarget(document.activeElement))
          toggleOpen()
      })
    }
  })

  const { theme } = createTheme()
  createEffect(
    () => ({
      activeDocument: pip().pipWindow?.document ?? document,
      theme: theme(),
    }),
    ({ activeDocument, theme: activeTheme }) => {
      setDocumentTheme(activeDocument, themeOwner, activeTheme)
      return () => clearDocumentTheme(activeDocument, themeOwner)
    },
  )

  return (
    <ThemeContextProvider theme={theme()}>
      <Show when={!hiddenInAutomation()}>
        <Portal mount={(pip().pipWindow ?? window).document.body}>
          <div ref={setRootEl} data-testid={TANSTACK_DEVTOOLS}>
            <Show when={isPanelVisible()}>
              <Trigger isOpen={isOpen} setIsOpen={toggleOpen} />
              <MainPanel
                isResizing={isResizing}
                isOpen={isOpen}
                isCollapsed={isCollapsed}
                hasSubheader={hasSubheader}
              >
                <ContentPanel
                  ref={(ref) => (panelRef = ref)}
                  handleDragStart={(event) => handleDragStart(panelRef, event)}
                  handleHeightChange={updateHeight}
                >
                  <WorkbenchHeader
                    showMarketplace={showMarketplace}
                    setShowMarketplace={setShowMarketplace}
                    toggleOpen={toggleOpen}
                  />
                  {/* Stays mounted while folded so it can slide shut. */}
                  <Show when={showsPluginsStrip()}>
                    <PluginsStrip isOpen={isOpen} />
                  </Show>
                  <TabContent
                    isOpen={isOpen()}
                    showMarketplace={showMarketplace()}
                  />
                </ContentPanel>
              </MainPanel>
            </Show>
            <SourceInspector />
          </div>
        </Portal>
      </Show>
    </ThemeContextProvider>
  )
}
