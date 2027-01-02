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
 * Rebuilds a constructed stylesheet for another window, since only the document that constructed a
 * sheet can adopt it. These sheets expose no source text, so a shorthand with `var()` that a
 * longhand in the same rule partly overrides is lost.
 * @param sheet - The stylesheet to rebuild.
 * @param target - The window to rebuild it for.
 * @returns The new stylesheet, not yet adopted.
 */
const rebuildStyleSheet = (sheet: CSSStyleSheet, target: Window) => {
  const { CSSStyleSheet: TargetStyleSheet } = target as Window &
    typeof globalThis
  const copy = new TargetStyleSheet({
    media: sheet.media.mediaText,
    disabled: sheet.disabled,
  })
  copy.replaceSync(serializeRules(sheet))
  return copy
}

/** The sheets in a popup that came from the page, as opposed to those a plugin added there. */
const copiedStyleSheets = new WeakSet<CSSStyleSheet>()

/**
 * Copies the page's adopted stylesheets into the popup. `document.styleSheets` does not list them.
 * @param pip - The popup to copy the stylesheets into.
 */
const copyAdoptedStyleSheets = (pip: Window) => {
  // Not supported before Safari 16.4 and Firefox 101, nor in jsdom.
  if (!('adoptedStyleSheets' in document)) return

  pip.document.adoptedStyleSheets = document.adoptedStyleSheets.map((sheet) => {
    const copy = rebuildStyleSheet(sheet, pip)
    copiedStyleSheets.add(copy)
    return copy
  })
}

/**
 * Brings the adopted stylesheets that plugins added in the popup back to the page. A plugin that
 * first mounts in the popup adds its styles only there, but its panel moves to the page on close.
 * @param pip - The popup that is about to close.
 */
const returnAdoptedStyleSheets = (pip: Window) => {
  if (!('adoptedStyleSheets' in document)) return

  const key = (sheet: CSSStyleSheet) =>
    JSON.stringify([
      sheet.media.mediaText,
      sheet.disabled,
      serializeRules(sheet),
    ])
  const present = new Set(document.adoptedStyleSheets.map(key))
  const added: Array<CSSStyleSheet> = []
  for (const sheet of pip.document.adoptedStyleSheets) {
    if (copiedStyleSheets.has(sheet) || present.has(key(sheet))) continue
    // A plugin that mounts again in a later popup adds its sheet again. The page then holds the
    // rebuilt one, whose rules can differ from the original's, so compare that version as well.
    const rebuilt = rebuildStyleSheet(sheet, window)
    if (present.has(key(rebuilt))) continue
    present.add(key(rebuilt))
    added.push(rebuilt)
  }
  if (added.length > 0) {
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, ...added]
  }
}

/** The `<style>` and `<link>` elements in a popup that the devtools put there, not a plugin. */
const ownStyleElements = new WeakSet<Element>()

const queryStyleElements = (root: ParentNode) =>
  root.querySelectorAll<HTMLStyleElement | HTMLLinkElement>(
    'style, link[rel~="stylesheet"]',
  )

/**
 * Identifies the styles an element applies, to find out whether the page already has them.
 * @param element - The element to identify.
 * @returns A key that elements applying the same styles share.
 */
const styleElementKey = (element: HTMLStyleElement | HTMLLinkElement) =>
  JSON.stringify(
    'href' in element
      ? ['link', element.media, element.disabled, element.href]
      : [
          'style',
          element.media,
          element.disabled,
          element.sheet ? serializeRules(element.sheet) : element.textContent,
        ],
  )

/**
 * Brings the `<style>` and `<link>` elements that plugins added to the popup's `<head>` back to the
 * page. Moves the elements instead of copying them, so a plugin can still update or remove its own.
 * @param pip - The popup that is about to close.
 */
const returnStyleElements = (pip: Window) => {
  const added = [...queryStyleElements(pip.document.head)].filter(
    (element) => !ownStyleElements.has(element),
  )
  if (added.length === 0) return

  const present = new Set(
    [...queryStyleElements(document)].map(styleElementKey),
  )
  for (const element of added) {
    // A plugin that mounts again in a later popup adds its styles again.
    if (present.has(styleElementKey(element))) continue
    const { disabled } = element
    const cssRules =
      !('href' in element) && element.sheet && serializeRules(element.sheet)
    document.head.appendChild(element)
    // Moving a `<style>` parses its text again, which drops changes made through the CSSOM, such as
    // `insertRule`, and enables it.
    if (!('href' in element) && element.sheet) {
      if (cssRules !== serializeRules(element.sheet)) {
        element.textContent = cssRules || ''
      }
      element.disabled = disabled
    }
    // Parsing serialized rules can change them, and the page then holds the changed version from an
    // earlier popup, so compare that as well.
    const key = styleElementKey(element)
    if (present.has(key)) element.remove()
    present.add(key)
  }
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
      returnAdoptedStyleSheets(w)
      returnStyleElements(w)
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
        style.media = styleSheet.media.mediaText
        // A serialized rule loses a shorthand with `var()` that a longhand in the same rule partly
        // overrides, so prefer the source text. It lacks changes made through the CSSOM, such as
        // `insertRule`. Fall back to the serialized rules when the two differ.
        style.textContent = style_node?.textContent || cssRules
        pip.document.head.appendChild(style)
        if (!style.sheet || serializeRules(style.sheet) !== cssRules) {
          style.textContent = cssRules
        }
        // Changing the text parses the sheet again, which enables it, so set this last.
        if (style.sheet) style.sheet.disabled = styleSheet.disabled
      } catch (e) {
        const link = document.createElement('link')
        if (styleSheet.href == null) {
          return
        }

        link.rel = 'stylesheet'
        link.type = styleSheet.type
        link.media = styleSheet.media.toString()
        link.href = styleSheet.href
        link.disabled = styleSheet.disabled
        pip.document.head.appendChild(link)
      }
    })
    copyAdoptedStyleSheets(pip)
    ensureDevtoolsStyles(pip.document)
    for (const element of queryStyleElements(pip.document.head)) {
      ownStyleElements.add(element)
    }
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
      const syncGooberStyles = () => {
        const pip_style = w.document.querySelector('#_goober')
        if (pip_style) {
          pip_style.textContent = gooberStyles.textContent
        }
      }
      const observer = new MutationObserver(syncGooberStyles)
      observer.observe(gooberStyles, {
        childList: true, // observe direct children
        subtree: true, // and lower descendants too
        characterDataOldValue: true, // pass old data to callback
      })
      // Setting `pipWindow` renders the detached panel, which adds styles after the copy was made and
      // before this observer exists.
      syncGooberStyles()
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
