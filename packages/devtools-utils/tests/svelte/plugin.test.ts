import { describe, expect, it, vi } from 'vitest'
import { createSveltePlugin } from '../../src/svelte/plugin'

// A stand-in for a real Svelte component — createSveltePlugin only stores the
// reference, it never mounts it, so an opaque function is sufficient here.
const FakeComponent = vi.fn<() => void>() as any
const pluginConfig = {
  Component: FakeComponent,
  name: 'My Plugin',
  id: 'my-plugin',
  defaultOpen: true,
}

describe('createSveltePlugin', () => {
  it('returns a [Plugin, NoOpPlugin] tuple of factory functions', () => {
    const result = createSveltePlugin(pluginConfig)
    expect(result).toHaveLength(2)
    const [Plugin, NoOpPlugin] = result
    expect(Plugin).toBeTypeOf('function')
    expect(NoOpPlugin).toBeTypeOf('function')
  })

  describe('Plugin()', () => {
    it('should return the metadata, the real component, and the forwarded props', () => {
      const [Plugin] = createSveltePlugin(pluginConfig)
      const props = { foo: 'bar' }
      expect(Plugin(props)).toStrictEqual({
        name: 'My Plugin',
        id: 'my-plugin',
        defaultOpen: true,
        component: FakeComponent,
        props,
      })
    })

    it('should work when no props are supplied', () => {
      const [Plugin] = createSveltePlugin(pluginConfig)
      expect(Plugin()).toStrictEqual({
        name: 'My Plugin',
        id: 'my-plugin',
        defaultOpen: true,
        component: FakeComponent,
        props: undefined,
      })
    })
  })

  describe('NoOpPlugin()', () => {
    it('should keep the metadata but swap in a no-op component', () => {
      const [, NoOpPlugin] = createSveltePlugin(pluginConfig)
      const noop = NoOpPlugin({ foo: 'bar' })
      expect(noop.name).toBe('My Plugin')
      expect(noop.id).toBe('my-plugin')
      expect(noop.defaultOpen).toBe(true)
      expect(noop.component).not.toBe(FakeComponent)
      expect(noop.component).toBeTypeOf('function')
      expect(noop.props).toStrictEqual({ foo: 'bar' })
    })
  })
})
