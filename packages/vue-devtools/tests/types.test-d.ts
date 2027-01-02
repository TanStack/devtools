import { assertType, describe, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { TanStackDevtools } from '../src'
import type { TanStackDevtoolsVuePlugin } from '../src/types'

const Panel = defineComponent({
  props: { extra: String },
  setup: () => () => h('div'),
})

describe('TanStackDevtoolsVuePlugin', () => {
  it('should accept a component with a string or component name', () => {
    assertType<Array<TanStackDevtoolsVuePlugin>>([
      { name: 'Panel', component: Panel, props: { extra: 'value' } },
      { id: 'panel', name: Panel, component: Panel, defaultOpen: true },
    ])
  })

  it('should only accept a boolean `defaultOpen`', () => {
    assertType<TanStackDevtoolsVuePlugin>({
      name: 'Panel',
      component: Panel,
      // @ts-expect-error `defaultOpen` must be a boolean
      defaultOpen: 'true',
    })
  })

  it('should require a component', () => {
    // @ts-expect-error the component is required
    assertType<TanStackDevtoolsVuePlugin>({ name: 'Panel' })
  })
})

describe('TanStackDevtools', () => {
  type Instance = InstanceType<typeof TanStackDevtools>

  it('should accept the props of the devtools', () => {
    h(TanStackDevtools, {
      plugins: [{ name: 'Panel', component: Panel }],
      config: { theme: 'dark' },
      eventBusConfig: { debug: true },
    })
  })

  it('should reject props of the wrong type', () => {
    // @ts-expect-error `plugins` must be an array
    h(TanStackDevtools, { plugins: 1 })

    // @ts-expect-error `plugins` must be an array
    assertType<Instance['$props']>({ plugins: 1 })
  })

  it('should not have unknown members on the instance', () => {
    // @ts-expect-error the component has no such member
    assertType<Instance['unknownMember']>(undefined)
  })

  it('should not have `undefined` in the keys of the props', () => {
    // @ts-expect-error `undefined` is not a key
    assertType<keyof Instance['$props']>(undefined)
  })
})
