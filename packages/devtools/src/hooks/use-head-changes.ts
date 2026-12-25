import { onSettled } from 'solid-js'

type HeadChange =
  | { kind: 'added'; node: Node }
  | { kind: 'removed'; node: Node }
  | {
      kind: 'attr'
      target: Element
      name: string | null
      oldValue: string | null
    }
  | { kind: 'title'; title: string }

type UseHeadChangesOptions = {
  /**
   * Set this to `false` to ignore attribute changes on elements inside `<head>`.
   * @defaultValue true
   */
  attributes?: boolean
  /**
   * Set this to `false` to ignore nodes added to or removed from `<head>`.
   * @defaultValue true
   */
  childList?: boolean
  /**
   * Set this to `false` to observe only `<head>` itself: its own attributes and the nodes added to
   * or removed from it, not changes inside those nodes. The separate `<title>` observer is not
   * affected, so also set `observeTitle` to `false` to ignore changes inside `<title>`.
   * @defaultValue true
   */
  subtree?: boolean
  /**
   * Set this to `false` to not observe `<title>` with an observer of its own.
   * @defaultValue true
   */
  observeTitle?: boolean
}

/**
 * Checks whether a node belongs to a `<style>` tag. In `<head>`, one never carries SEO metadata,
 * and CSS-in-JS libraries write into it constantly: goober alone re-stamps its `nonce` attribute
 * and rewrites its text on every `css()` call. Reporting those as head changes feeds a loop: the
 * consumer re-renders, the re-render emits CSS, the CSS mutates `<head>`, and the observer fires
 * again. Stylesheets are filtered out so only real metadata reaches the consumer.
 * @param node - The changed node.
 * @returns `true` if it is a `<style>` element or text inside one.
 */
const isStyleNode = (node: Node): boolean => {
  const element =
    node.nodeType === 3 /* Node.TEXT_NODE */ ? node.parentNode : node
  return (element as Element | null)?.nodeName === 'STYLE'
}

/**
 * Watches `<head>` for changes until the owner is disposed. Changes to `<style>` elements are left
 * out, except the removal of text from one. With `observeTitle`, an empty `<title>` is added if the
 * page has none, so that it can be observed. One change of the title can be reported more than
 * once.
 * @param onChange - Called for each change. `raw` is the mutation it comes from, and is missing for
 * changes reported by the separate `<title>` observer.
 * @param opts - Which changes to watch. All of them by default.
 */
export function createHeadChanges(
  onChange: (change: HeadChange, raw?: MutationRecord) => void,
  opts: UseHeadChangesOptions = {},
) {
  const {
    attributes = true,
    childList = true,
    subtree = true,
    observeTitle = true,
  } = opts

  onSettled(() => {
    const headObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'childList') {
          m.addedNodes.forEach((node) => {
            if (!isStyleNode(node)) onChange({ kind: 'added', node }, m)
          })
          m.removedNodes.forEach((node) => {
            if (!isStyleNode(node)) onChange({ kind: 'removed', node }, m)
          })
        } else if (m.type === 'attributes') {
          if (isStyleNode(m.target)) continue
          const el = m.target as Element
          onChange(
            {
              kind: 'attr',
              target: el,
              name: m.attributeName,
              oldValue: m.oldValue ?? null,
            },
            m,
          )
        } else {
          // If someone mutates a Text node inside <title>, surface it as a title change.
          const isInTitle =
            m.target.parentNode &&
            (m.target.parentNode as Element).tagName.toLowerCase() === 'title'
          if (isInTitle) onChange({ kind: 'title', title: document.title }, m)
        }
      }
    })

    headObserver.observe(document.head, {
      childList,
      attributes,
      subtree,
      attributeOldValue: attributes,
      characterData: true, // helps catch <title> text node edits
      characterDataOldValue: false,
    })

    // Extra explicit observer for <title>, since `document.title = "..."`
    // may not always bubble as a head mutation in all setups.
    let titleObserver: MutationObserver | undefined
    if (observeTitle) {
      const titleEl =
        document.head.querySelector('title') ||
        // create a <title> if missing so future changes are observable
        document.head.appendChild(document.createElement('title'))

      titleObserver = new MutationObserver(() => {
        onChange({ kind: 'title', title: document.title })
      })
      titleObserver.observe(titleEl, {
        childList: true,
        characterData: true,
        subtree: true,
      })
    }

    return () => {
      headObserver.disconnect()
      titleObserver?.disconnect()
    }
  })
}
