import { describe, expectTypeOf, it } from 'vitest'
import { devtoolsEventClient } from '../src'
import type {
  DevtoolsEventClient,
  OutdatedDeps,
  PackageJson,
  PluginInjection,
} from '../src'

describe('devtoolsEventClient', () => {
  it('should be an instance of DevtoolsEventClient', () => {
    expectTypeOf(devtoolsEventClient).toEqualTypeOf<DevtoolsEventClient>()
  })

  it('should infer the payload type of emit from the event name', () => {
    devtoolsEventClient.emit('install-devtools', {
      packageName: '@tanstack/react-query-devtools',
      pluginName: 'TanStack Query',
    })
    devtoolsEventClient.emit('trigger-toggled', { isOpen: true })
    // @ts-expect-error the payload does not match the event
    devtoolsEventClient.emit('trigger-toggled', { isOpen: 'true' })
    // @ts-expect-error the event is not in the event map
    devtoolsEventClient.emit('unknown', {})
  })

  it('should infer the payload type of on from the event name', () => {
    devtoolsEventClient.on('ready', (event) => {
      expectTypeOf(event.payload).toEqualTypeOf<{
        packageJson: PackageJson | null
        outdatedDeps: OutdatedDeps | null
      }>()
    })
    devtoolsEventClient.on('bump-package-version', (event) => {
      expectTypeOf(event.payload).toEqualTypeOf<
        PluginInjection & {
          devtoolsPackage: string
          minVersion?: string
        }
      >()
    })
  })
})
