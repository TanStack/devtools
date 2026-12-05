import { assertType, describe, it } from 'vitest'
import { defineComponent, h } from 'vue'
import type { TanStackDevtoolsVuePlugin } from '../src/types'

const Panel = defineComponent({
  props: { extra: String },
  setup: () => () => h('div'),
})

describe('TanStackDevtoolsVuePlugin', () => {
  it('should accept a component with a string or component name', () => {
    assertType<Array<TanStackDevtoolsVuePlugin>>([
      { name: 'Panel', component: Panel, props: { extra: 'value' } },
      { id: 'panel', name: Panel, component: Panel },
    ])
  })

  it('should require a component', () => {
    // @ts-expect-error the component is required
    assertType<TanStackDevtoolsVuePlugin>({ name: 'Panel' })
  })
})
