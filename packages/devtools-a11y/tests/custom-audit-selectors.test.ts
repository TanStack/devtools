import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runCustomRules } from '../src/core/utils/custom-audit.utils'
import {
  clearHighlights,
  highlightAllIssues,
  scrollToElement,
} from '../src/core/utils/ui.utils'

describe('custom audit selector escaping', () => {
  let container: HTMLElement
  let scrollIntoViewMock: ReturnType<typeof vi.fn<Element['scrollIntoView']>>
  let errorSpy: ReturnType<typeof vi.spyOn>
  let warnSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    container = document.createElement('main')
    document.body.append(container)
    scrollIntoViewMock = vi.fn<Element['scrollIntoView']>()
    HTMLElement.prototype.scrollIntoView = scrollIntoViewMock
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    clearHighlights()
    container.remove()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('should produce a valid selector for tailwind utility classes without CSS.escape', () => {
    vi.stubGlobal('CSS', undefined)

    const target = document.createElement('div')
    target.className = 'hover:bg-blue-500 w-1/2 p-[10px] bg-black/50 !mt-2'
    target.setAttribute('role', 'button')
    container.append(target)

    const issues = runCustomRules(container, {
      clickHandlerOnNonInteractive: false,
      mouseOnlyEventHandlers: false,
      staticElementInteraction: true,
    })

    expect(issues).toHaveLength(1)
    const selector = issues[0]!.nodes[0]!.selector
    expect(selector).toBe(
      'main > div.hover\\:bg-blue-500.w-1\\/2.p-\\[10px\\].bg-black\\/50.\\!mt-2',
    )

    expect(document.querySelector(selector)).toBe(target)
    expect(Array.from(document.querySelectorAll(selector))).toStrictEqual([
      target,
    ])

    highlightAllIssues(issues)
    expect(target).toHaveClass('tsd-a11y-highlight')
    expect(errorSpy).not.toHaveBeenCalled()

    expect(scrollToElement(selector)).toBe(true)
    expect(scrollIntoViewMock).toHaveBeenCalledTimes(1)
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it.each([
    ['react useId format', ':r1:', '#\\:r1\\:'],
    ['digit-starting id', '123-box', '#\\31 23-box'],
    ['dash-digit id', '-1-box', '#-\\31 -box'],
    ['lone dash id', '-', '#\\-'],
    ['unicode id', 'card-café', '#card-café'],
  ])(
    'should produce a valid selector for an element with %s (%s)',
    (_, id, expectedSelector) => {
      vi.stubGlobal('CSS', undefined)

      const target = document.createElement('div')
      target.id = id
      target.setAttribute('role', 'button')
      container.append(target)

      const issues = runCustomRules(container, {
        clickHandlerOnNonInteractive: false,
        mouseOnlyEventHandlers: false,
        staticElementInteraction: true,
      })

      expect(issues).toHaveLength(1)
      const selector = issues[0]!.nodes[0]!.selector
      expect(selector).toBe(expectedSelector)

      expect(document.querySelector(selector)).toBe(target)
      expect(Array.from(document.querySelectorAll(selector))).toStrictEqual([
        target,
      ])

      highlightAllIssues(issues)
      expect(target).toHaveClass('tsd-a11y-highlight')
      expect(errorSpy).not.toHaveBeenCalled()

      expect(scrollToElement(selector)).toBe(true)
      expect(scrollIntoViewMock).toHaveBeenCalledTimes(1)
      expect(warnSpy).not.toHaveBeenCalled()
    },
  )

  it.each([
    ['null character', 'a\0b', '#a\uFFFDb'],
    ['control characters', 'a\x01\x1f\x7fb', '#a\\1 \\1f \\7f b'],
  ])(
    'should escape %s per CSSOM specification in fallback mode',
    (_, id, expectedSelector) => {
      vi.stubGlobal('CSS', undefined)

      const target = document.createElement('div')
      target.id = id
      target.setAttribute('role', 'button')
      container.append(target)

      const issues = runCustomRules(container, {
        clickHandlerOnNonInteractive: false,
        mouseOnlyEventHandlers: false,
        staticElementInteraction: true,
      })

      expect(issues).toHaveLength(1)
      expect(issues[0]!.nodes[0]!.selector).toBe(expectedSelector)
    },
  )

  it('should produce a valid selector when an ancestor has a react id and tailwind classes', () => {
    vi.stubGlobal('CSS', undefined)

    const ancestor = document.createElement('section')
    ancestor.id = ':r0:'

    const wrapper = document.createElement('div')
    wrapper.className = 'sm:grid-cols-2 gap-[12px] w-1/2'

    const sibling = document.createElement('span')
    const target = document.createElement('span')
    target.className = '1 hover:text-white'
    target.setAttribute('role', 'button')

    wrapper.append(sibling, target)
    ancestor.append(wrapper)
    container.append(ancestor)

    const issues = runCustomRules(container, {
      clickHandlerOnNonInteractive: false,
      mouseOnlyEventHandlers: false,
      staticElementInteraction: true,
    })

    expect(issues).toHaveLength(1)
    const selector = issues[0]!.nodes[0]!.selector
    expect(selector).toBe(
      '#\\:r0\\: > div.sm\\:grid-cols-2.gap-\\[12px\\].w-1\\/2 > span.\\31 .hover\\:text-white:nth-of-type(2)',
    )

    expect(document.querySelector(selector)).toBe(target)
    expect(Array.from(document.querySelectorAll(selector))).toStrictEqual([
      target,
    ])

    highlightAllIssues(issues)
    expect(target).toHaveClass('tsd-a11y-highlight')
    expect(errorSpy).not.toHaveBeenCalled()

    expect(scrollToElement(selector)).toBe(true)
    expect(scrollIntoViewMock).toHaveBeenCalledTimes(1)
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('should delegate to globalThis.CSS.escape when available', () => {
    const escapeMock = vi.fn<(ident: string) => string>((ident) =>
      ident.replace(/([^\w-])/g, '\\$1'),
    )
    vi.stubGlobal('CSS', { escape: escapeMock })

    const ancestor = document.createElement('section')
    ancestor.id = ':r0:'

    const target = document.createElement('div')
    target.className = 'hover:bg-blue-500 w-1/2'
    target.setAttribute('role', 'button')

    ancestor.append(target)
    container.append(ancestor)

    const issues = runCustomRules(container, {
      clickHandlerOnNonInteractive: false,
      mouseOnlyEventHandlers: false,
      staticElementInteraction: true,
    })

    expect(issues).toHaveLength(1)
    const selector = issues[0]!.nodes[0]!.selector
    expect(selector).toBe('#\\:r0\\: > div.hover\\:bg-blue-500.w-1\\/2')
    expect(escapeMock).toHaveBeenCalledWith(':r0:')
    expect(escapeMock).toHaveBeenCalledWith('hover:bg-blue-500')
    expect(escapeMock).toHaveBeenCalledWith('w-1/2')

    expect(document.querySelector(selector)).toBe(target)
    expect(Array.from(document.querySelectorAll(selector))).toStrictEqual([
      target,
    ])

    highlightAllIssues(issues)
    expect(target).toHaveClass('tsd-a11y-highlight')
    expect(errorSpy).not.toHaveBeenCalled()

    expect(scrollToElement(selector)).toBe(true)
    expect(scrollIntoViewMock).toHaveBeenCalledTimes(1)
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('should keep plain ids and class names unchanged', () => {
    vi.stubGlobal('CSS', undefined)

    const withId = document.createElement('div')
    withId.id = 'my-card'
    withId.setAttribute('role', 'button')

    const parent = document.createElement('section')
    parent.id = 'panel_main'

    const withClasses = document.createElement('span')
    withClasses.className = 'btn primary'
    withClasses.setAttribute('role', 'button')

    parent.append(withClasses)
    container.append(withId, parent)

    const issues = runCustomRules(container, {
      clickHandlerOnNonInteractive: false,
      mouseOnlyEventHandlers: false,
      staticElementInteraction: true,
    })

    expect(issues).toHaveLength(2)
    expect(issues[0]!.nodes[0]!.selector).toBe('#my-card')
    expect(issues[1]!.nodes[0]!.selector).toBe('#panel_main > span.btn.primary')
  })
})
