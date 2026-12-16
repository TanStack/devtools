import { defineWorkflow, manual, setup } from '@tanstack-source/ci'

export default defineWorkflow('validate-skills', {
  on: [manual()],
  cancelOlderRuns: false,
}).job('validate', {
  egress: ['nodejs.org', 'registry.npmjs.org'],
  steps: [
    setup.node({ version: '20.19.5' }),
    {
      name: 'Install Intent CLI',
      run: 'npm install -g @tanstack/intent@0.0.41',
    },
    {
      name: 'Validate skill files',
      run: `status=0
for dir in skills packages/*/skills; do
  if [ -d "$dir" ]; then
    echo "Validating $dir..."
    intent validate "$dir" || status=1
  fi
done
exit "$status"`,
    },
  ],
})
