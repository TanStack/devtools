import { describe, expect, it } from 'vitest'
import { createApp, defineComponent, h } from 'vue'
import { createVuePlugin } from '../../src/vue/plugin'

const Component = defineComponent({
  props: { extra: { type: String, required: true } },
  setup: (props) => () => h('p', props.extra),
})

function render(component: Parameters<typeof h>[0], props: object) {
  const host = document.createElement('div')
  const app = createApp({ render: () => h(component, props) })
  app.mount(host)
  return { host, app }
}

describe('createVuePlugin', () => {
  it('should return the name, the component, and the props', () => {
    const [Plugin] = createVuePlugin('Test', Component)
    const props = { extra: 'value' }

    expect(Plugin(props)).toStrictEqual({
      name: 'Test',
      component: Component,
      props,
    })
  })

  it('should return empty props when called without them', () => {
    const [Plugin, NoOpPlugin] = createVuePlugin(
      'Test',
      defineComponent({ setup: () => () => null }),
    )

    expect(Plugin().props).toStrictEqual({})
    expect(NoOpPlugin().props).toStrictEqual({})
  })

  it('should render the component of the plugin', () => {
    const [Plugin] = createVuePlugin('Test', Component)
    const { component, props } = Plugin({ extra: 'value' })
    const { host, app } = render(component, props)

    expect(host.innerHTML).toBe('<p>value</p>')
    app.unmount()
  })

  it('should keep the name and the props of the no-op plugin but render nothing', () => {
    const [, NoOpPlugin] = createVuePlugin('Test', Component)
    const props = { extra: 'value' }
    const noop = NoOpPlugin(props)

    expect(noop.name).toBe('Test')
    expect(noop.props).toBe(props)
    expect(noop.component).not.toBe(Component)

    const { host, app } = render(noop.component, noop.props)

    expect(host.children).toHaveLength(0)
    expect(host.textContent).toBe('')
    app.unmount()
  })

  describe('with an options object', () => {
    const options = {
      name: 'Test',
      id: 'test',
      defaultOpen: true,
      Component,
    }

    it('should return the details, the component, and the props', () => {
      const [Plugin] = createVuePlugin(options)
      const props = { extra: 'value' }

      expect(Plugin(props)).toStrictEqual({
        name: 'Test',
        id: 'test',
        defaultOpen: true,
        component: Component,
        props,
      })
    })

    it('should return the same plugin as the separate arguments when only the name is given', () => {
      const props = { extra: 'value' }
      const [Plugin] = createVuePlugin({ name: 'Test', Component })
      const [PositionalPlugin] = createVuePlugin('Test', Component)

      expect(Plugin(props)).toStrictEqual(PositionalPlugin(props))
    })

    it('should return empty props when called without them', () => {
      const [Plugin, NoOpPlugin] = createVuePlugin({
        name: 'Test',
        Component: defineComponent({ setup: () => () => null }),
      })

      expect(Plugin().props).toStrictEqual({})
      expect(NoOpPlugin().props).toStrictEqual({})
    })

    it('should keep the details and the props of the no-op plugin but render nothing', () => {
      const [, NoOpPlugin] = createVuePlugin(options)
      const props = { extra: 'value' }
      const noop = NoOpPlugin(props)

      expect(noop).toStrictEqual({
        name: 'Test',
        id: 'test',
        defaultOpen: true,
        component: expect.any(Function),
        props,
      })

      const { host, app } = render(noop.component, noop.props)

      expect(host.children).toHaveLength(0)
      expect(host.textContent).toBe('')
      app.unmount()
    })
  })
})
