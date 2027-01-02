import { render } from '@solidjs/web'
import { TanStackDevtools } from '@tanstack/solid-devtools'
import App from './App'
import CustomDevtoolsPanel from './CustomDevtoolsPanel'

render(
  () => (
    <>
      <App />

      <TanStackDevtools
        eventBusConfig={{ debug: true }}
        plugins={[
          {
            name: 'Custom devtools',
            // A function creates the panel when it opens, not with the app
            render: () => <CustomDevtoolsPanel />,
          },
        ]}
      />
    </>
  ),
  document.getElementById('root')!,
)
