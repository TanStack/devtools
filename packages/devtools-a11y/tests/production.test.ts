import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock(import('@tanstack/devtools-utils/react'), async (importOriginal) => {
  const original = await importOriginal()
  return {
    ...original,
    createReactPanel: vi.fn<typeof original.createReactPanel>(
      original.createReactPanel,
    ),
  }
})
vi.mock(import('@tanstack/devtools-utils/solid'), async (importOriginal) => {
  const original = await importOriginal()
  return {
    ...original,
    createSolidPanel: vi.fn<typeof original.createSolidPanel>(
      original.createSolidPanel,
    ),
  }
})
vi.mock(import('@tanstack/devtools-utils/preact'), { spy: true })
vi.mock(import('@tanstack/devtools-utils/vue'), { spy: true })
vi.mock(import('@tanstack/devtools-utils/svelte'), { spy: true })
vi.mock(import('@tanstack/devtools-utils/angular'), async (importOriginal) => {
  const original = await importOriginal()
  return {
    ...original,
    createAngularPanel: vi.fn<typeof original.createAngularPanel>(
      original.createAngularPanel,
    ),
  }
})

describe('production entries', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it.each([
    {
      framework: 'react',
      importEntry: () => import('../src/react/production/A11yDevtools'),
      createPanel: async () =>
        (await import('@tanstack/devtools-utils/react')).createReactPanel,
    },
    {
      framework: 'solid',
      importEntry: () => import('../src/solid/production/A11yDevtools'),
      createPanel: async () =>
        (await import('@tanstack/devtools-utils/solid')).createSolidPanel,
    },
    {
      framework: 'preact',
      importEntry: () => import('../src/preact/production/A11yDevtools'),
      createPanel: async () =>
        (await import('@tanstack/devtools-utils/preact')).createPreactPanel,
    },
    {
      framework: 'vue',
      importEntry: () => import('../src/vue/production/A11yDevtools'),
      createPanel: async () =>
        (await import('@tanstack/devtools-utils/vue')).createVuePanel,
    },
    {
      framework: 'svelte',
      importEntry: () => import('../src/svelte/production/A11yDevtools'),
      createPanel: async () =>
        (await import('@tanstack/devtools-utils/svelte')).createSveltePanel,
    },
    {
      framework: 'angular',
      importEntry: () => import('../src/angular/production/A11yDevtools'),
      createPanel: async () =>
        (await import('@tanstack/devtools-utils/angular')).createAngularPanel,
    },
  ])(
    'mounts the real accessibility core from the $framework production entry when NODE_ENV is production',
    async ({ importEntry, createPanel }) => {
      vi.stubEnv('NODE_ENV', 'production')
      vi.resetModules()
      const { A11yDevtoolsCore } = await import('../src/core/core')

      await importEntry()

      await expect(createPanel()).resolves.toHaveBeenCalledWith(
        A11yDevtoolsCore,
      )
    },
  )
})
