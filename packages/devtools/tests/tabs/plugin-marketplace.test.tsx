import { fireEvent, render } from '@solidjs/testing-library'
import { devtoolsEventClient } from '@tanstack/devtools-client'
import { ThemeContextProvider } from '@tanstack/devtools-ui'
import { flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DevtoolsProvider } from '../../src/context/devtools-context'
import { PluginMarketplace } from '../../src/tabs/plugin-marketplace'
import type { PackageJson } from '@tanstack/devtools-client'

describe('PluginMarketplace', () => {
  const listeners = new Map<string, (event: any) => void>()
  const receive = (event: string, payload: unknown) => {
    listeners.get(event)?.({ payload })
    flush()
  }
  const packageJson = (routerVersion: string): PackageJson => ({
    dependencies: { react: '^19.0.0', '@tanstack/react-router': routerVersion },
  })

  beforeEach(() => {
    localStorage.clear()
    vi.spyOn(devtoolsEventClient, 'emit').mockImplementation(() => {})
    vi.spyOn(devtoolsEventClient, 'on').mockImplementation(
      (event, listener) => {
        listeners.set(event, listener)
        return () => listeners.delete(event)
      },
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should offer to install the plugin after its required package was bumped', () => {
    const { getByText } = render(() => (
      <ThemeContextProvider theme="dark">
        <DevtoolsProvider>
          <PluginMarketplace />
        </DevtoolsProvider>
      </ThemeContextProvider>
    ))
    const getCard = () =>
      getByText('@tanstack/react-router-devtools').closest('[data-tsd-surface]')
    receive('package-json-read', { packageJson: packageJson('^0.9.0') })
    const button = getCard()?.querySelector('button')
    expect(button).toHaveTextContent('Bump Version')

    fireEvent.click(button!)
    flush()
    expect(getCard()).toHaveTextContent('Installing...')
    receive('package-json-updated', { packageJson: packageJson('^1.0.0') })
    receive('devtools-installed', {
      packageName: '@tanstack/react-router-devtools',
      success: true,
    })

    expect(getCard()?.querySelector('button')).toHaveTextContent(
      'Install Devtools',
    )
  })
})
