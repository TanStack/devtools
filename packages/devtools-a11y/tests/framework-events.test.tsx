// cspell:ignore clickfalse keydownfalse

import '@angular/compiler'
import { Component, createComponent } from '@angular/core'
import { createApplication } from '@angular/platform-browser'
import { render as renderSolid } from '@solidjs/web'
import { h as preactH, render as renderPreact } from 'preact'
import { createElement } from 'react'
import { flushSync as flushReactSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { flushSync, mount, unmount } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h as vueH } from 'vue'
import { runCustomRules } from '../src/core/utils/custom-audit.utils'
import ClickHandlers from './ClickHandlers.svelte'

const handler = () => {}

/**
 * The elements that every framework renders. Each has a click or mouse down handler, except `child`.
 */
const renderers = {
  React: (root: HTMLElement) => {
    // React sets `onclick` on the element it renders into, so the rule only skips those with a common ID
    root.id = 'root'
    const reactRoot = createRoot(root)
    flushReactSync(() => {
      reactRoot.render([
        createElement(
          'div',
          { key: 'click', id: 'click', onClick: handler },
          createElement('span', { id: 'child' }),
        ),
        createElement('div', {
          key: 'mouse-down',
          id: 'mouse-down',
          onMouseDown: handler,
        }),
        createElement('div', {
          key: 'tabindex',
          id: 'tabindex',
          tabIndex: 0,
          onClick: handler,
        }),
        createElement('div', {
          key: 'role',
          id: 'role',
          role: 'button',
          tabIndex: 0,
          onClick: handler,
        }),
        createElement('div', {
          key: 'keyboard',
          id: 'keyboard',
          onClick: handler,
          onKeyDown: handler,
        }),
        createElement('button', {
          key: 'button',
          id: 'button',
          onClick: handler,
        }),
      ])
    })
    return () => flushReactSync(() => reactRoot.unmount())
  },
  Preact: (root: HTMLElement) => {
    renderPreact(
      [
        preactH(
          'div',
          { id: 'click', onClick: handler },
          preactH('span', { id: 'child' }),
        ),
        preactH('div', { id: 'mouse-down', onMouseDown: handler }),
        preactH('div', { id: 'tabindex', tabIndex: 0, onClick: handler }),
        preactH('div', {
          id: 'role',
          role: 'button',
          tabIndex: 0,
          onClick: handler,
        }),
        preactH('div', {
          id: 'keyboard',
          onClick: handler,
          onKeyDown: handler,
        }),
        preactH('button', { id: 'button', onClick: handler }),
      ],
      root,
    )
    return () => renderPreact(null, root)
  },
  Vue: (root: HTMLElement) => {
    const app = createApp(() => [
      vueH('div', { id: 'click', onClick: handler }, [
        vueH('span', { id: 'child' }),
      ]),
      vueH('div', { id: 'mouse-down', onMousedown: handler }),
      vueH('div', { id: 'tabindex', tabindex: 0, onClickOnce: handler }),
      vueH('div', {
        id: 'role',
        role: 'button',
        tabindex: 0,
        onClick: handler,
      }),
      vueH('div', { id: 'keyboard', onClick: handler, onKeydown: handler }),
      vueH('button', { id: 'button', onClick: handler }),
    ])
    app.mount(root)
    return () => app.unmount()
  },
  Svelte: (root: HTMLElement) => {
    const component = mount(ClickHandlers, { target: root })
    flushSync()
    return () => unmount(component)
  },
  Solid: (root: HTMLElement) =>
    renderSolid(
      () => (
        <>
          <div id="click" onClick={handler}>
            <span id="child" />
          </div>
          <div id="mouse-down" onMouseDown={handler} />
          <div id="tabindex" tabindex="0" onClick={handler} />
          <div id="role" role="button" tabindex="0" onClick={handler} />
          <div id="keyboard" onClick={handler} onKeyDown={handler} />
          <button id="button" onClick={handler} />
        </>
      ),
      root,
    ),
  Angular: async (root: HTMLElement) => {
    const ClickHandlersComponent = Component({
      selector: 'click-handlers',
      template: `
        <div id="click" (click)="handler()"><span id="child"></span></div>
        <div id="mouse-down" (mousedown)="handler()"></div>
        <div id="tabindex" tabindex="0" (click)="handler()"></div>
        <div id="role" role="button" tabindex="0" (click)="handler()"></div>
        <div id="keyboard" (click)="handler()" (keydown.enter)="handler()"></div>
        <button id="button" (click)="handler()"></button>
      `,
    })(
      class {
        handler = handler
      },
    )
    const app = await createApplication()
    const component = createComponent(ClickHandlersComponent, {
      environmentInjector: app.injector,
      hostElement: root,
    })
    app.attachView(component.hostView)
    component.changeDetectorRef.detectChanges()
    return () => app.destroy()
  },
}

describe('click handlers of frameworks', () => {
  let root: HTMLElement

  const audit = () =>
    runCustomRules(document).map(({ ruleId, impact, nodes }) => ({
      ruleId,
      impact,
      selector: nodes[0]!.selector,
    }))

  const clickIssue = (selector: string, impact = 'serious') => ({
    ruleId: 'click-handler-on-non-interactive',
    impact,
    selector,
  })

  beforeEach(() => {
    // Frameworks that delegate events add their listeners to this element
    root = document.createElement('section')
    document.body.append(root)
  })

  afterEach(() => {
    root.remove()
    vi.unstubAllGlobals()
  })

  it.each(Object.entries(renderers))(
    'should be found on the elements rendered by %s',
    async (_, renderFramework) => {
      const cleanup = await renderFramework(root)

      expect(root.querySelector('#child')).toBeInTheDocument()
      expect(audit()).toStrictEqual([
        clickIssue('#click'),
        clickIssue('#mouse-down'),
        clickIssue('#tabindex', 'moderate'),
        {
          ruleId: 'static-element-interaction',
          impact: 'moderate',
          selector: '#role',
        },
      ])

      await cleanup()
    },
  )

  it.each([
    {
      framework: 'Preact',
      renderProps: (props: object) =>
        renderPreact(preactH('div', { id: 'click', ...props }), root),
    },
    {
      framework: 'Vue',
      renderProps: (props: object) => {
        root.replaceChildren()
        createApp(() => vueH('div', { id: 'click', ...props })).mount(root)
      },
    },
  ])(
    'should not include those for the capture phase in $framework',
    ({ renderProps }) => {
      renderProps({ onClick: handler })
      expect(audit()).toStrictEqual([clickIssue('#click')])

      renderProps({ onClickCapture: handler })
      expect(audit()).toStrictEqual([])
    },
  )

  it('should not include those that were removed', () => {
    const renderHandler = (onClick?: () => void) =>
      renderPreact(preactH('div', { id: 'click', onClick }), root)

    renderHandler(handler)
    expect(audit()).toStrictEqual([clickIssue('#click')])

    renderHandler()
    expect(audit()).toStrictEqual([])
  })

  // The properties that these versions set, since only the latest versions are installed
  it.each([
    {
      version: 'Preact 10',
      click: { l: { clickfalse: handler } },
      keyboard: { l: { clickfalse: handler, keydownfalse: handler } },
    },
    {
      version: 'Vue 3.3',
      click: { _vei: { onClick: handler } },
      keyboard: { _vei: { onClick: handler, onKeydown: handler } },
    },
    {
      version: 'Svelte 5.0',
      click: { __click: handler },
      keyboard: { __click: handler, __keydown: handler },
    },
  ])('should be found in $version', ({ click, keyboard }) => {
    const element = document.createElement('div')
    element.id = 'click'
    root.append(element)

    Object.assign(element, click)
    expect(audit()).toStrictEqual([clickIssue('#click')])

    Object.assign(element, keyboard)
    expect(audit()).toStrictEqual([])
  })

  it('should not fail the audit when Angular throws for an element', () => {
    vi.stubGlobal('ng', {
      getListeners: () => {
        throw new Error('Expecting instance of DOM Element')
      },
    })
    root.innerHTML = '<div id="click" onclick="void 0"></div><div></div>'

    expect(audit()).toContainEqual(clickIssue('#click'))
  })

  it('should not include the outputs of Angular components', () => {
    vi.stubGlobal('ng', {
      getListeners: () => [{ name: 'click', type: 'output' }],
    })
    root.innerHTML = '<div id="click"></div>'

    expect(audit()).toStrictEqual([])
  })
})
