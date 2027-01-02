import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildPluginCards } from '../../src/tabs/marketplace/plugin-utils'
import { getAllPluginMetadata } from '../../src/tabs/plugin-registry'

const getPlugin = (packageName: string) =>
  getAllPluginMetadata().find((plugin) => plugin.packageName === packageName)

describe('plugin registry', () => {
  it('should import the a11y plugin from an entry that the package exports', () => {
    const a11yDir = resolve(import.meta.dirname, '../../../devtools-a11y')
    const { exports } = JSON.parse(
      readFileSync(resolve(a11yDir, 'package.json'), 'utf-8'),
    )
    const pluginImport = getPlugin('@tanstack/devtools-a11y')?.pluginImport

    expect(exports).toHaveProperty([`./${pluginImport?.subpath}`])
    expect(
      readFileSync(
        resolve(a11yDir, `src/${pluginImport?.subpath}/index.ts`),
        'utf-8',
      ),
    ).toContain(`export const ${pluginImport?.importName} =`)
  })

  it.each([
    // The IDs that the devtools give to the plugins of these packages.
    ['@tanstack/devtools-a11y', 'tanstack-a11y-0'],
    ['@tanstack/react-form-devtools', 'tanstack-form-0'],
    ['@santosvilanculos/bevor-react', 'inertia-3-0'],
  ])('should recognize %s by its registered ID', (packageName, id) => {
    const required = getPlugin(packageName)?.requires
    const cards = buildPluginCards(
      {
        dependencies: required
          ? { [required.packageName]: required.minVersion }
          : {},
        devDependencies: { [packageName]: '*' },
      },
      'react',
      new Set([id]),
      [],
    )

    expect(
      cards.find((card) => card.devtoolsPackage === packageName)?.actionType,
    ).toBe('already-installed')
  })
})
