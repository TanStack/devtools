import { TanStackDevtools } from '@tanstack/preact-devtools'
import { PreactQueryDevtoolsPanel } from '@tanstack/preact-query-devtools'

export default function DevtoolsExample() {
  return (
    <TanStackDevtools
      eventBusConfig={{
        connectToServerBus: true,
      }}
      plugins={[
        {
          name: 'TanStack Query',
          render: <PreactQueryDevtoolsPanel />,
        },
      ]}
    />
  )
}
