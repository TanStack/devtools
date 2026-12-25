import { defineWorkflow, manual, setup } from '@tanstack-source/ci'

export default defineWorkflow('pr', {
  on: [manual()],
  env: { NX_NO_CLOUD: 'true', NX_PARALLEL: '3' },
})
  .job('test', {
    checkout: { depth: 0 },
    egress: ['nodejs.org', 'registry.npmjs.org'],
    steps: [
      setup.node(),
      setup.pnpm(),
      { name: 'Install dependencies', run: 'pnpm install --frozen-lockfile' },
      { name: 'Check all projects', run: 'pnpm run test:ci' },
    ],
  })
  .job('e2e', {
    image: 'browser',
    checkout: { depth: 0 },
    egress: [
      'nodejs.org',
      'registry.npmjs.org',
      'cdn.playwright.dev',
      'storage.googleapis.com',
      'playwright.download.prss.microsoft.com',
    ],
    steps: [
      setup.node(),
      setup.pnpm(),
      { name: 'Install dependencies', run: 'pnpm install --frozen-lockfile' },
      { name: 'Build packages', run: 'pnpm run build:all' },
      {
        name: 'Install Playwright Chromium',
        run: 'pnpm --filter @tanstack/devtools-e2e-react-vite exec playwright install chromium',
      },
      { name: 'Run E2E tests', run: 'pnpm run test:e2e' },
    ],
  })
