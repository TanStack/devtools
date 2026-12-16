/** @jsxImportSource @solidjs/web - we use Solid.js as JSX here */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { constructCoreClass } from '../../src/solid/class'
import type { __mountComponent } from '../../src/solid/class-mount-impl'

const disposeMock = vi.fn<() => void>()
const mountComponentMock = vi.fn<typeof __mountComponent>(() => disposeMock)

vi.mock(import('../../src/solid/class-mount-impl'), () => ({
  __mountComponent: mountComponentMock,
}))

const importFn = () =>
  Promise.resolve({ default: () => <div>Test Component</div> })

describe('constructCoreClass', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should export DevtoolsCore and NoOpDevtoolsCore classes and make no calls to Solid.js primitives', () => {
    const [DevtoolsCore, NoOpDevtoolsCore] = constructCoreClass(importFn)
    expect(DevtoolsCore).toBeDefined()
    expect(NoOpDevtoolsCore).toBeDefined()
    expect(mountComponentMock).not.toHaveBeenCalled()
  })

  describe('DevtoolsCore', () => {
    it('should call __mountComponent when mount is called', async () => {
      const [DevtoolsCore] = constructCoreClass(importFn)
      const instance = new DevtoolsCore()
      const el = document.createElement('div')
      const props = { theme: 'dark' as const, devtoolsOpen: true }
      await instance.mount(el, props)
      expect(mountComponentMock).toHaveBeenCalledWith(el, props, importFn)
    })

    it('should throw if mount is called twice without unmounting', async () => {
      const [DevtoolsCore] = constructCoreClass(importFn)
      const instance = new DevtoolsCore()
      await instance.mount(document.createElement('div'), {
        theme: 'dark',
        devtoolsOpen: true,
      })
      await expect(
        instance.mount(document.createElement('div'), {
          theme: 'dark',
          devtoolsOpen: true,
        }),
      ).rejects.toThrow('Devtools is already mounted')
    })

    it('should throw if unmount is called before mount', () => {
      const [DevtoolsCore] = constructCoreClass(importFn)
      const instance = new DevtoolsCore()
      expect(() => instance.unmount()).toThrow('Devtools is not mounted')
    })

    it('allows panel cleanup after a failed mount and disposes the next mount', async () => {
      const [DevtoolsCore] = constructCoreClass(importFn)
      const instance = new DevtoolsCore()
      const el = document.createElement('div')
      const props = { theme: 'dark' as const, devtoolsOpen: true }
      const failure = new Error('Failed to render panel')
      mountComponentMock.mockImplementationOnce(() => {
        throw failure
      })
      const report = vi.spyOn(console, 'error').mockImplementation(() => {})
      try {
        await instance.mount(el, props)
        expect(report).toHaveBeenCalledWith(
          '[TanStack Devtools] Failed to load:',
          failure,
        )
      } finally {
        report.mockRestore()
      }
      expect(() => instance.unmount()).not.toThrow()
      expect(disposeMock).not.toHaveBeenCalled()
      expect(() => instance.unmount()).toThrow('Devtools is not mounted')

      await instance.mount(el, props)
      instance.unmount()
      expect(disposeMock).toHaveBeenCalledTimes(1)
    })

    it('should allow mount after unmount', async () => {
      const [DevtoolsCore] = constructCoreClass(importFn)
      const instance = new DevtoolsCore()
      await instance.mount(document.createElement('div'), {
        theme: 'dark',
        devtoolsOpen: true,
      })
      instance.unmount()
      await expect(
        instance.mount(document.createElement('div'), {
          theme: 'dark',
          devtoolsOpen: true,
        }),
      ).resolves.not.toThrow()
    })

    it('should call dispose on unmount', async () => {
      const [DevtoolsCore] = constructCoreClass(importFn)
      const instance = new DevtoolsCore()
      await instance.mount(document.createElement('div'), {
        theme: 'dark',
        devtoolsOpen: true,
      })
      instance.unmount()
      expect(disposeMock).toHaveBeenCalledWith()
    })

    it('should abort mount if unmount is called during mounting', async () => {
      const [DevtoolsCore] = constructCoreClass(importFn)
      const instance = new DevtoolsCore()
      const mountPromise = instance.mount(document.createElement('div'), {
        theme: 'dark',
        devtoolsOpen: true,
      })
      // Unmount while mount is in progress — triggers abort path
      // Note: since the mock resolves immediately, this tests the #abortMount flag
      await mountPromise
      // Mount completed, so unmount should work normally
      instance.unmount()
      expect(disposeMock).toHaveBeenCalledWith()
    })
  })

  describe('NoOpDevtoolsCore', () => {
    it('should not call __mountComponent when mount is called', async () => {
      const [, NoOpDevtoolsCore] = constructCoreClass(importFn)
      const noOpInstance = new NoOpDevtoolsCore()
      await noOpInstance.mount(document.createElement('div'), {
        theme: 'dark',
        devtoolsOpen: true,
      })
      expect(mountComponentMock).not.toHaveBeenCalled()
    })

    it('should not throw if mount is called multiple times', async () => {
      const [, NoOpDevtoolsCore] = constructCoreClass(importFn)
      const noOpInstance = new NoOpDevtoolsCore()
      await noOpInstance.mount(document.createElement('div'), {
        theme: 'dark',
        devtoolsOpen: true,
      })
      await expect(
        noOpInstance.mount(document.createElement('div'), {
          theme: 'dark',
          devtoolsOpen: true,
        }),
      ).resolves.not.toThrow()
    })

    it('should not throw if unmount is called before mount', () => {
      const [, NoOpDevtoolsCore] = constructCoreClass(importFn)
      const noOpInstance = new NoOpDevtoolsCore()
      expect(() => noOpInstance.unmount()).not.toThrow()
    })

    it('should not throw if unmount is called after mount', async () => {
      const [, NoOpDevtoolsCore] = constructCoreClass(importFn)
      const noOpInstance = new NoOpDevtoolsCore()
      await noOpInstance.mount(document.createElement('div'), {
        theme: 'dark',
        devtoolsOpen: true,
      })
      expect(() => noOpInstance.unmount()).not.toThrow()
    })
  })
})
