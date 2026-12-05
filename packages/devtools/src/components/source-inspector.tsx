import { createEventListener } from '@solid-primitives/event-listener'
import { createElementSize } from '@solid-primitives/resize-observer'
import {
  createHeldKeys,
  createHotkeyScopesState,
  resolveModifier,
} from '@tanstack/solid-hotkeys'
import { createEffect, createMemo, createSignal, createStore } from 'solid-js'
import { createDevtoolsSettings } from '../context/use-devtools-context'
import { DEVTOOLS_HOTKEY_SCOPE } from '../utils/constants'

export const SourceInspector = () => {
  const { settings } = createDevtoolsSettings()
  const highlightStateInit = () => ({
    element: null as HTMLElement | null,
    bounding: { width: 0, height: 0, left: 0, top: 0 },
    dataSource: '',
  })

  const [highlightState, setHighlightState] = createStore(highlightStateInit())
  const resetHighlight = () => {
    setHighlightState(() => highlightStateInit())
  }

  const [nameTagRef, setNameTagRef] = createSignal<HTMLDivElement | null>(null)
  const nameTagSize = createElementSize(() => nameTagRef())

  const [mousePosition, setMousePosition] = createStore({ x: 0, y: 0 })
  createEventListener(document, 'mousemove', (e) => {
    setMousePosition((position) => {
      position.x = e.clientX
      position.y = e.clientY
    })
  })

  const heldKeys = createHeldKeys()
  // Held keys aren't a hotkey, so the app's exclusive scope doesn't stop them.
  // Follow it as the devtools hotkeys do.
  const scopes = createHotkeyScopesState()

  const [disabledAfterClick, setDisabledAfterClick] = createSignal(false)

  // Exactly the inspect keys: holding another key as well turns it off.
  const isHighlightingKeysHeld = createMemo(() => {
    const keys = new Set<string>(
      settings().inspectHotkey.map((key) => resolveModifier(key)),
    )
    const held = heldKeys()
    return (
      keys.size > 0 &&
      held.length === keys.size &&
      held.every((key) => keys.has(key))
    )
  })

  createEffect(isHighlightingKeysHeld, (held) => {
    if (!held) setDisabledAfterClick(false)
  })

  const isActive = createMemo(
    () =>
      isHighlightingKeysHeld() &&
      !disabledAfterClick() &&
      !scopes().suspended.includes(DEVTOOLS_HOTKEY_SCOPE),
  )

  createEffect(isActive, (active) => {
    document.body.style.cursor = active ? 'pointer' : ''
  })

  createEffect(
    () => (isActive() ? { x: mousePosition.x, y: mousePosition.y } : null),
    (point) => {
      if (!point) {
        resetHighlight()
        return
      }

      const target = document.elementFromPoint(point.x, point.y)

      if (!(target instanceof HTMLElement)) {
        resetHighlight()
        return
      }

      if (target === highlightState.element) {
        return
      }

      const dataSource = target.getAttribute('data-tsd-source')
      if (!dataSource) {
        resetHighlight()
        return
      }

      const rect = target.getBoundingClientRect()
      const bounding = {
        width: rect.width,
        height: rect.height,
        left: rect.left,
        top: rect.top,
      }

      setHighlightState(() => ({
        element: target,
        bounding,
        dataSource,
      }))
    },
  )

  const openSourceUrl = (source: string) => {
    // A host that injects `data-tsd-source` without `@tanstack/devtools-vite`
    // has no `__tsd/open-source` to answer, and usually its own parameter shape,
    // so the whole URL is replaceable rather than just its base.
    const buildUrl = settings().openSourceUrl
    if (buildUrl) return new URL(buildUrl(source), location.origin)

    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    const baseUrl = new URL(import.meta.env?.BASE_URL ?? '/', location.origin)
    return new URL(
      `__tsd/open-source?source=${encodeURIComponent(source)}`,
      baseUrl,
    )
  }

  createEventListener(document, 'click', (e) => {
    if (!highlightState.element) return

    // Snapshot the source before any signal writes: setDisabledAfterClick
    // below flips isActive, which causes the highlight effect to run
    // resetHighlight() and clear dataSource before we reach the reads below.
    const source = highlightState.dataSource

    window.getSelection()?.removeAllRanges()
    e.preventDefault()
    e.stopPropagation()
    setDisabledAfterClick(true)

    if (settings().sourceAction === 'copy-path') {
      navigator.clipboard.writeText(source).catch(() => {})
      return
    }

    fetch(openSourceUrl(source)).catch(() => {})
  })

  const currentElementBoxStyles = createMemo(() => {
    if (highlightState.element) {
      return {
        display: 'block',
        width: `${highlightState.bounding.width}px`,
        height: `${highlightState.bounding.height}px`,
        left: `${highlightState.bounding.left}px`,
        top: `${highlightState.bounding.top}px`,

        'background-color': 'oklch(55.4% 0.046 257.417 /0.25)', // semantic-color-exempt: source-highlight-alpha
        transition: 'all 0.05s linear',
        position: 'fixed' as const,
        'z-index': 9999,
      }
    }
    return {
      display: 'none',
    }
  })

  const fileNameStyles = createMemo(() => {
    if (highlightState.element && nameTagRef()) {
      const windowWidth = window.innerWidth
      const nameTagHeight = nameTagSize.height || 26
      const nameTagWidth = nameTagSize.width || 0
      let left = highlightState.bounding.left
      let top = highlightState.bounding.top - nameTagHeight - 4

      if (top < 0) {
        top = highlightState.bounding.top + highlightState.bounding.height + 4
      }

      if (left + nameTagWidth > windowWidth) {
        left = windowWidth - nameTagWidth - 4
      }

      if (left < 0) {
        left = 4
      }

      return {
        position: 'fixed' as const,
        left: `${left}px`,
        top: `${top}px`,
        'background-color': 'oklch(55.4% 0.046 257.417 /0.80)', // semantic-color-exempt: source-highlight-alpha
        color: 'white',
        padding: '2px 4px',
        fontSize: '12px',
        'border-radius': '2px',
        'z-index': 10000,
        visibility: 'visible' as const,
        transition: 'all 0.05s linear',
      }
    }
    return {
      display: 'none',
    }
  })

  return (
    <>
      <div
        ref={setNameTagRef}
        style={{ ...fileNameStyles(), 'pointer-events': 'none' }}
      >
        {highlightState.dataSource}
      </div>
      <div style={{ ...currentElementBoxStyles(), 'pointer-events': 'none' }} />
    </>
  )
}
