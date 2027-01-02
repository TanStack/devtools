import { EventProbePanel } from '@tanstack/devtools-e2e/event-probe'
import { TanStackDevtools } from '@tanstack/react-devtools'
import React from 'react'
import { createRoot } from 'react-dom/client'

function DemoPlugin() {
  return <div data-testid="demo-plugin">demo plugin content</div>
}

function App() {
  return (
    <>
      <h1>devtools e2e host</h1>
      <input data-testid="text-input" placeholder="type here" />
      <button
        data-testid="open-app-dialog"
        onClick={() =>
          document.querySelector<HTMLDialogElement>('#app-dialog')!.showModal()
        }
      >
        open app dialog
      </button>
      <dialog id="app-dialog" data-testid="app-dialog">
        <button data-testid="app-dialog-button">inside app dialog</button>
      </dialog>
      <TanStackDevtools
        config={{
          theme: 'dark',
          defaultOpen: new URLSearchParams(location.search).has('default-open'),
          requireUrlFlag: new URLSearchParams(location.search).has('gated'),
          hideInAutomation: new URLSearchParams(location.search).has(
            'automation-hidden',
          ),
          openAsModal: new URLSearchParams(location.search).has(
            'open-as-modal',
          ),
        }}
        plugins={[
          {
            id: 'demo',
            name: 'Demo',
            defaultOpen: true,
            render: <DemoPlugin />,
          },
          {
            id: 'event-probe',
            name: 'Event Probe',
            render: <EventProbePanel />,
          },
          // Off by default, so the other tests keep their two plugins.
          ...(new URLSearchParams(location.search).has('element-titles')
            ? [
                {
                  id: 'unstyled-title',
                  name: <span>Unstyled</span>,
                  render: <DemoPlugin />,
                },
                {
                  id: 'colored-title',
                  name: (
                    <span style={{ color: 'rgb(255, 0, 0)' }}>Colored</span>
                  ),
                  render: <DemoPlugin />,
                },
              ]
            : []),
        ]}
      />
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
