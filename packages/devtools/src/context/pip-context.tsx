import { delegateEvents } from '@solidjs/web'
import { ensureDevtoolsStyles } from '@tanstack/devtools-ui/internal'
import {
  createContext,
  createEffect,
  createMemo,
  createSignal,
  useContext as getContext,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { Accessor } from 'solid-js'

interface PiPProviderProps {
  children: JSX.Element
  //  localStore: StorageObject<string>
  //  setLocalStore: StorageSetter<string, unknown>
  disabled?: boolean
}

type PiPContextType = {
  pipWindow: Window | null
  requestPipWindow: (settings: string) => void
  closePipWindow: () => void
  disabled: boolean
}

const PiPContext = createContext<Accessor<PiPContextType>>()

const serializeRules = (sheet: CSSStyleSheet) =>
  [...sheet.cssRules].map((rule) => rule.cssText).join('\n')

/**
 * Copies the page's adopted stylesheets into the popup. `document.styleSheets` does not list them,
 * and only the document that constructed a sheet can adopt it, so each one is rebuilt from its rules.
 * These sheets expose no source text, so a shorthand with `var()` that a longhand in the same rule
 * partly overrides is still lost.
 * @param pip - The popup to copy the stylesheets into.
 */
const copyAdoptedStyleSheets = (pip: Window) => {
  // Not supported before Safari 16.4 and Firefox 101, nor in jsdom.
  if (!('adoptedStyleSheets' in document)) return

  const { CSSStyleSheet: PipStyleSheet } = pip as Window & typeof globalThis
  pip.document.adoptedStyleSheets = document.adoptedStyleSheets.map((sheet) => {
    const copy = new PipStyleSheet({
      media: sheet.media.mediaText,
      disabled: sheet.disabled,
    })
    copy.replaceSync(serializeRules(sheet))
    return copy
  })
}

/**
 * Provides the picture-in-picture window, a popup the devtools can be moved into. The popup gets a
 * copy of the page's styles, and is closed when the page unloads.
 * @param props - The children, and a `disabled` flag that is only passed on through the context.
 * @returns The children, wrapped in the context provider.
 */
export const PiPProvider = (props: PiPProviderProps) => {
  // Expose pipWindow that is currently active
  const [pipWindow, setPipWindow] = createSignal<Window | null>(null)

  // Close pipWindow programmatically
  const closePipWindow = () => {
    const w = pipWindow()
    if (w != null) {
      w.close()
      setPipWindow(null)
    }
  }

  // Open new pipWindow
  const requestPipWindow = (settings: string) => {
    // We don't want to allow multiple requests.
    if (pipWindow() != null) {
      return
    }

    const pip = window.open('', 'TSDT-Devtools-Panel', `${settings},popup`)

    if (!pip) {
      throw new Error(
        'Failed to open popup. Please allow popups for this site to view the devtools in picture-in-picture mode.',
      )
    }

    if (import.meta.hot && typeof import.meta.hot.on === 'function') {
      import.meta.hot.on('vite:beforeUpdate', () => {
        localStorage.setItem('pip_open', 'false')
        closePipWindow()
      })
    }
    window.addEventListener('beforeunload', () => {
      localStorage.setItem('pip_open', 'false')
      closePipWindow()
    })
    // Remove existing styles
    pip.document.head.innerHTML = ''
    // Remove existing body
    pip.document.body.innerHTML = ''

    pip.document.title = 'TanStack Devtools'
    pip.document.body.style.margin = '0'

    // Detect when window is closed by user
    pip.addEventListener('pagehide', () => {
      localStorage.setItem('pip_open', 'false')
      closePipWindow()
    })

    // It is important to copy all parent window styles. Otherwise, there would be no CSS available at all
    // https://developer.chrome.com/docs/web-platform/document-picture-in-picture/#copy-style-sheets-to-the-picture-in-picture-window
    ;[...document.styleSheets].forEach((styleSheet) => {
      try {
        const cssRules = serializeRules(styleSheet)
        const style = document.createElement('style')
        const style_node = styleSheet.ownerNode
        let style_id = ''

        if (style_node && 'id' in style_node) {
          style_id = style_node.id
        }

        if (style_id) {
          style.setAttribute('id', style_id)
        }
        // A serialized rule loses a shorthand with `var()` that a longhand in the same rule partly
        // overrides, so prefer the source text. It lacks changes made through the CSSOM, such as
        // `insertRule`. Fall back to the serialized rules when the two differ.
        style.textContent = style_node?.textContent || cssRules
        pip.document.head.appendChild(style)
        if (!style.sheet || serializeRules(style.sheet) !== cssRules) {
          style.textContent = cssRules
        }
      } catch (e) {
        const link = document.createElement('link')
        if (styleSheet.href == null) {
          return
        }

        link.rel = 'stylesheet'
        link.type = styleSheet.type
        link.media = styleSheet.media.toString()
        link.href = styleSheet.href
        pip.document.head.appendChild(link)
      }
    })
    copyAdoptedStyleSheets(pip)
    ensureDevtoolsStyles(pip.document)
    // The Portal that renders into this window registers it with the render
    // root, so delegated events reach it once their names are declared.
    delegateEvents([
      'focusin',
      'focusout',
      'pointermove',
      'keydown',
      'pointerdown',
      'pointerup',
      'click',
      'mousedown',
      'input',
    ])

    setPipWindow(pip)
  }

  createEffect(pipWindow, (w) => {
    // Setup mutation observer for goober styles with id `_goober
    const gooberStyles = document.querySelector('#_goober')
    if (gooberStyles && w) {
      const observer = new MutationObserver(() => {
        const pip_style = w.document.querySelector('#_goober')
        if (pip_style) {
          pip_style.textContent = gooberStyles.textContent
        }
      })
      observer.observe(gooberStyles, {
        childList: true, // observe direct children
        subtree: true, // and lower descendants too
        characterDataOldValue: true, // pass old data to callback
      })
      return () => observer.disconnect()
    }
    return undefined
  })

  const value = createMemo(() => ({
    pipWindow: pipWindow(),
    requestPipWindow,
    closePipWindow,
    disabled: props.disabled ?? false,
  }))

  return <PiPContext value={value}>{props.children}</PiPContext>
}

/**
 * Reads the picture-in-picture context.
 * @returns An accessor for the open window, which is `null` while the devtools are attached, and
 * for the functions that open and close it.
 */
export const createPiPWindow = () => getContext(PiPContext)
