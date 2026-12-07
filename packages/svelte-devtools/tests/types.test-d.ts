import { assertType, describe, it } from 'vitest'
import type { Component } from 'svelte'
import type { TanStackDevtoolsSveltePlugin } from '../src/types'

const Panel: Component<{ extra: string }> = () => ({})

describe('TanStackDevtoolsSveltePlugin', () => {
  it('should accept a component with a string or component name', () => {
    assertType<Array<TanStackDevtoolsSveltePlugin>>([
      { name: 'Panel', component: Panel, props: { extra: 'value' } },
      { id: 'panel', name: Panel, component: Panel, defaultOpen: true },
    ])
  })

  it('should require a component', () => {
    // @ts-expect-error the component is required
    assertType<TanStackDevtoolsSveltePlugin>({ name: 'Panel' })
  })
})
