/** @jsxImportSource preact */

import { render } from 'preact'
import { act } from 'preact/test-utils'
import { describe, expect, it } from 'vitest'
import { createPreactPlugin } from '../../src/preact/plugin'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { JSX } from 'preact'
import type { DevtoolsPanelProps } from '../../src/preact/panel'

interface PanelProps extends DevtoolsPanelProps {
  label: string
}

const Panel = ({ label, theme, devtoolsOpen, visible }: PanelProps) => (
  <p>{[label, theme, devtoolsOpen, String(visible)].join(':')}</p>
)

const initialProps: TanStackDevtoolsPluginProps = {
  theme: 'dark',
  devtoolsOpen: true,
}

interface TestPlugin {
  render: (el: HTMLElement, props: TanStackDevtoolsPluginProps) => JSX.Element
}

/** Renders the plugin, and returns a function that passes new plugin props to it. */
function mount(plugin: TestPlugin) {
  const host = document.createElement('div')
  const update = (props: TanStackDevtoolsPluginProps) =>
    act(() => render(plugin.render(host, props), host))
  update(initialProps)
  return { host, update }
}

describe('createPreactPlugin', () => {
  it('should pass the plugin props and the custom props to the component', () => {
    const [Plugin] = createPreactPlugin({ name: 'Test', Component: Panel })
    const { host, update } = mount(Plugin({ label: 'custom' }))

    expect(host.textContent).toBe('custom:dark:true:undefined')

    update({ theme: 'light', devtoolsOpen: false, visible: true })
    expect(host.textContent).toBe('custom:light:false:true')
  })

  it('should let the custom props override the plugin props', () => {
    const [Plugin] = createPreactPlugin({ name: 'Test', Component: Panel })
    const { host, update } = mount(Plugin({ label: 'custom', theme: 'light' }))

    expect(host.textContent).toBe('custom:light:true:undefined')

    update({ theme: 'dark', devtoolsOpen: false })
    expect(host.textContent).toBe('custom:light:false:undefined')
  })

  it('should pass only the plugin props when called without custom props', () => {
    const received: Array<object> = []
    const [Plugin] = createPreactPlugin({
      name: 'Test',
      Component: (props) => {
        received.push({ ...props })
        return <p>{props.theme}</p>
      },
    })
    const { host } = mount(Plugin())

    expect(host.textContent).toBe('dark')
    expect(received).toStrictEqual([{ theme: 'dark', devtoolsOpen: true }])
  })

  it('should keep the details of the plugin', () => {
    const plugins = createPreactPlugin({
      name: 'Test',
      id: 'test',
      defaultOpen: true,
      Component: Panel,
    })

    for (const Plugin of plugins) {
      expect(Plugin({ label: 'custom' })).toStrictEqual({
        name: 'Test',
        id: 'test',
        defaultOpen: true,
        render: expect.any(Function),
      })
    }
  })

  it.each([
    { type: 'null', value: null, html: '' },
    { type: 'undefined', value: undefined, html: '' },
    { type: 'false', value: false, html: '' },
    { type: 'a string', value: 'text', html: 'text' },
    { type: 'a number', value: 1, html: '1' },
    { type: 'an array', value: ['a', null, <i key="i" />], html: 'a<i></i>' },
    { type: 'a fragment', value: <>fragment</>, html: 'fragment' },
  ])('should render a component that returns $type', ({ value, html }) => {
    const [Plugin] = createPreactPlugin({
      name: 'Test',
      Component: () => value,
    })
    const { host } = mount(Plugin())

    expect(host.innerHTML).toBe(html)
  })

  it('should render nothing from the no-op plugin', () => {
    const [, NoOpPlugin] = createPreactPlugin({
      name: 'Test',
      Component: Panel,
    })
    const { host } = mount(NoOpPlugin({ label: 'custom' }))

    expect(host.childNodes).toHaveLength(0)
  })
})
