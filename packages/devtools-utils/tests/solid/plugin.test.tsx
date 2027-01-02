/** @jsxImportSource @solidjs/web - we use Solid.js as JSX here */

import { render } from '@solidjs/web'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'
import { createSolidPlugin } from '../../src/solid/plugin'
import type { JSX } from '@solidjs/web'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { DevtoolsPanelProps } from '../../src/solid/panel'

interface PanelProps extends DevtoolsPanelProps {
  label: string
}

const Panel = (props: PanelProps) => (
  <p>
    {[props.label, props.theme, props.devtoolsOpen, String(props.visible)].join(
      ':',
    )}
  </p>
)

const initialProps: TanStackDevtoolsPluginProps = {
  theme: 'dark',
  devtoolsOpen: true,
}

interface TestPlugin {
  render: (el: HTMLElement, props: TanStackDevtoolsPluginProps) => JSX.Element
}

/**
 * Renders the plugin once with reactive props, as the Solid devtools do, and returns a function that
 * changes them.
 */
function mount(plugin: TestPlugin) {
  const host = document.createElement('div')
  const [current, setCurrent] = createSignal(initialProps)
  const props: TanStackDevtoolsPluginProps = {
    get theme() {
      return current().theme
    },
    get devtoolsOpen() {
      return current().devtoolsOpen
    },
    get visible() {
      return current().visible
    },
  }
  render(() => plugin.render(host, props), host)
  const update = (next: TanStackDevtoolsPluginProps) => {
    setCurrent(next)
    flush()
  }
  return { host, update }
}

describe('createSolidPlugin', () => {
  it('should pass the plugin props and the custom props to the component', () => {
    const [Plugin] = createSolidPlugin({ name: 'Test', Component: Panel })
    const { host, update } = mount(Plugin({ label: 'custom' }))

    expect(host.textContent).toBe('custom:dark:true:undefined')

    update({ theme: 'light', devtoolsOpen: false, visible: true })
    expect(host.textContent).toBe('custom:light:false:true')
  })

  it('should let the custom props override the plugin props', () => {
    const [Plugin] = createSolidPlugin({ name: 'Test', Component: Panel })
    const { host, update } = mount(Plugin({ label: 'custom', theme: 'light' }))

    expect(host.textContent).toBe('custom:light:true:undefined')

    update({ theme: 'dark', devtoolsOpen: false })
    expect(host.textContent).toBe('custom:light:false:undefined')
  })

  it('should pass only the plugin props when called without custom props', () => {
    const received: Array<object> = []
    const [Plugin] = createSolidPlugin({
      name: 'Test',
      Component: (props) => {
        received.push({ ...props })
        return <p>{props.theme}</p>
      },
    })
    const { host } = mount(Plugin())

    expect(host.textContent).toBe('dark')
    expect(received).toStrictEqual([
      { theme: 'dark', devtoolsOpen: true, visible: undefined },
    ])
  })

  it('should keep the details of the plugin', () => {
    const plugins = createSolidPlugin({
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

  it('should render nothing from the no-op plugin', () => {
    const [, NoOpPlugin] = createSolidPlugin({ name: 'Test', Component: Panel })
    const { host } = mount(NoOpPlugin({ label: 'custom' }))

    expect(host.childNodes).toHaveLength(0)
  })

  it('should update the rendered component in place', () => {
    let created = 0
    const [count, setCount] = createSignal(1)
    const [Plugin] = createSolidPlugin({
      name: 'Test',
      Component: (props: DevtoolsPanelProps & { count: number }) => {
        created++
        return <p>{`${props.count}:${props.theme}`}</p>
      },
    })
    const { host, update } = mount(
      Plugin({
        get count() {
          return count()
        },
      }),
    )
    expect(host.textContent).toBe('1:dark')

    setCount(2)
    update({ theme: 'light', devtoolsOpen: true })
    expect(host.textContent).toBe('2:light')
    expect(created).toBe(1)
  })
})
