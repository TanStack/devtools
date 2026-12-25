import { defineWorkflow, manual, setup } from '@tanstack-source/ci'

export default defineWorkflow('autofix', {
  on: [manual()],
  env: { NX_NO_CLOUD: 'true' },
}).job('format', {
  egress: ['nodejs.org', 'registry.npmjs.org'],
  steps: [
    setup.node(),
    setup.pnpm(),
    { name: 'Install dependencies', run: 'pnpm install --frozen-lockfile' },
    { name: 'Check formatting', run: 'pnpm format --check' },
  ],
})
