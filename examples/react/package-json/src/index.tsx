import { TanStackDevtools } from '@tanstack/react-devtools'
import { createRoot } from 'react-dom/client'
import { PackageJsonPanel } from './package-json-panel'

function App() {
  return (
    <>
      <main>
        <h1>Package.json panel</h1>
        <p>
          Open the Package.json panel in TanStack Devtools to read this
          example's package.json and find its outdated dependencies.
        </p>
      </main>
      <TanStackDevtools
        eventBusConfig={{
          connectToServerBus: true,
        }}
        plugins={[
          {
            name: 'Package.json',
            render: () => <PackageJsonPanel />,
          },
        ]}
      />
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
