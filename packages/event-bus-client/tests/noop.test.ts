import { describe, expect, it, vi } from 'vitest'
import { EventClient as RootEventClient } from '../src'
import { EventClientNoOp } from '../src/noop'

type TestEvents = {
  event: { foo: string }
}

describe('EventClientNoOp', () => {
  it('emit does not dispatch to the window bus and does not throw', () => {
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent')
    const client = new EventClientNoOp<TestEvents>({ pluginId: 'test' })
    expect(() => client.emit('event', { foo: 'bar' })).not.toThrow()
    expect(dispatchSpy).not.toHaveBeenCalled()
    dispatchSpy.mockRestore()
  })

  it('on/onAll/onAllPluginEvents return a callable no-op cleanup and never invoke the callback', () => {
    const client = new EventClientNoOp<TestEvents>({ pluginId: 'test' })
    const cb = vi.fn<(event: unknown) => void>()

    const off = client.on('event', cb)
    const offAll = client.onAll(cb)
    const offPlugin = client.onAllPluginEvents(cb)

    expect(off).toBeTypeOf('function')
    expect(offAll).toBeTypeOf('function')
    expect(offPlugin).toBeTypeOf('function')

    client.emit('event', { foo: 'bar' })

    expect(cb).not.toHaveBeenCalled()
    expect(() => {
      off()
      offAll()
      offPlugin()
    }).not.toThrow()
  })

  it('getPluginId returns the configured id', () => {
    const client = new EventClientNoOp<TestEvents>({ pluginId: 'test' })
    expect(client.getPluginId()).toBe('test')
  })

  it('createEventPayload returns the namespaced payload object', () => {
    const client = new EventClientNoOp<TestEvents>({ pluginId: 'test' })
    expect(client.createEventPayload('event', { foo: 'bar' })).toStrictEqual({
      type: 'test:event',
      payload: { foo: 'bar' },
      pluginId: 'test',
    })
  })
})

describe('root export (resolver)', () => {
  it('resolves to the no-op outside development (vitest NODE_ENV="test")', () => {
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent')
    const client = new RootEventClient<TestEvents>({ pluginId: 'test' })
    client.emit('event', { foo: 'bar' })
    expect(dispatchSpy).not.toHaveBeenCalled()
    dispatchSpy.mockRestore()
  })

  it('supports extension as a base class with full typing', () => {
    class Extended extends RootEventClient<TestEvents> {
      constructor() {
        super({ pluginId: 'extended' })
      }
    }
    const ext = new Extended()
    expect(ext.getPluginId()).toBe('extended')
  })
})

describe('root export (resolver) in development', () => {
  it('resolves to the real client in development (dispatches to the bus)', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.resetModules()
    const { EventClient: DevEventClient } = await import('../src')

    const dispatchSpy = vi.spyOn(window, 'dispatchEvent')
    const client = new DevEventClient<TestEvents>({ pluginId: 'test' })
    client.emit('event', { foo: 'bar' })
    // The real client lazily dispatches a 'tanstack-connect' CustomEvent on the
    // first emit; the no-op never touches window.
    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'tanstack-connect' }),
    )

    dispatchSpy.mockRestore()
    vi.unstubAllEnvs()
    vi.resetModules()
  })
})
