import { afterEach, describe, expect, it, vi } from 'vitest'

// oxlint-disable-next-line vitest/prefer-import-in-mock -- the stub factories return plain objects instead of React elements, so they do not match the typed module
vi.mock('@tanstack/devtools-utils/react', () => ({
  createReactPanel: () => [() => null, () => null],
  createReactPlugin: ({ name }: { name: string }) => [
    () => ({ name, render: () => ({ type: Symbol.for('development') }) }),
    () => ({ name, render: () => ({ type: Symbol.for('react.fragment') }) }),
  ],
}))

describe('devtools-a11y', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  describe('devtools', () => {
    it('should pass', () => {
      expect(true).toBe(true)
    })
  })

  it('keeps the React accessibility plugin a no-op in production', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.resetModules()
    const { a11yDevtoolsPlugin } = await import('../src/react/index')
    const definition = a11yDevtoolsPlugin()
    expect(definition.name).toBe('TanStack A11y')
    const rendered = definition.render(document.createElement('div'), {
      theme: 'dark',
      devtoolsOpen: true,
    })
    expect(rendered).toMatchObject({ type: Symbol.for('react.fragment') })
  })

  it.each([
    {
      framework: 'Preact',
      importEntry: () => import('../src/preact/index'),
      importPanels: () => import('../src/preact/A11yDevtools'),
      importPlugins: () => import('../src/preact/plugin'),
    },
    {
      framework: 'Vue',
      importEntry: () => import('../src/vue/index'),
      importPanels: () => import('../src/vue/A11yDevtools'),
      importPlugins: () => import('../src/vue/plugin'),
    },
    {
      framework: 'Svelte',
      importEntry: () => import('../src/svelte/index'),
      importPanels: () => import('../src/svelte/A11yDevtools'),
      importPlugins: () => import('../src/svelte/plugin'),
    },
  ])(
    'exports the real $framework panel and plugin only in development',
    async ({ importEntry, importPanels, importPlugins }) => {
      vi.stubEnv('NODE_ENV', 'development')
      vi.resetModules()
      const development = await importEntry()
      const developmentPanels = await importPanels()
      const developmentPlugins = await importPlugins()

      expect(development.A11yDevtoolsPanel).toBe(
        developmentPanels.A11yDevtoolsPanel,
      )
      expect(development.a11yDevtoolsPlugin).toBe(
        developmentPlugins.a11yDevtoolsPlugin,
      )
      expect(development.a11yDevtoolsPlugin().name).toBe('TanStack A11y')

      vi.stubEnv('NODE_ENV', 'production')
      vi.resetModules()
      const production = await importEntry()
      const productionPanels = await importPanels()
      const productionPlugins = await importPlugins()

      expect(production.A11yDevtoolsPanel).toBe(
        productionPanels.A11yDevtoolsPanelNoOp,
      )
      expect(production.a11yDevtoolsPlugin).toBe(
        productionPlugins.a11yDevtoolsNoOpPlugin,
      )
      expect(production.a11yDevtoolsPlugin().name).toBe('TanStack A11y')
    },
  )
})
