import { defineWorkflow, manual, setup } from '@tanstack-source/ci'

const install = [
  setup.node(),
  setup.pnpm(),
  { name: 'Install dependencies', run: 'pnpm install --frozen-lockfile' },
]

export default defineWorkflow('previews', {
  on: [manual()],
  env: { NX_NO_CLOUD: 'true', NX_PARALLEL: '3' },
})
  .job('packages', {
    egress: ['nodejs.org', 'registry.npmjs.org'],
    permissions: { packages: 'preview' },
    steps: [...install, { name: 'Build packages', run: 'pnpm run build:all' }],
  })
  .job('versions', {
    egress: ['nodejs.org', 'registry.npmjs.org'],
    steps: [
      ...install,
      {
        name: 'Preview package versions',
        do: async (ctx) => {
          const { stdout } = await ctx.sh(`node --input-type=module <<'NODE'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const fromCli = createRequire(require.resolve('@changesets/cli'))
const getReleasePlan = fromCli('@changesets/get-release-plan').default
// Omit the base ref so Changesets includes every pending change and dependent bump.
const { releases } = await getReleasePlan(process.cwd())
const bumps = releases.filter((release) => release.type !== 'none')

console.log('### Version preview')
console.log()
if (bumps.length === 0) {
  console.log('No pending version changes.')
} else {
  console.log('| Package | Current | Next | Bump |')
  console.log('| --- | --- | --- | --- |')
  for (const { name, oldVersion, newVersion, type } of bumps) {
    console.log('|', name, '|', oldVersion, '|', newVersion, '|', type, '|')
  }
}
NODE`)
          ctx.summary(stdout)
        },
      },
    ],
  })
