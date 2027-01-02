import { a11yDevtoolsPlugin } from '@tanstack/devtools-a11y/react'
import { TanStackDevtools } from '@tanstack/react-devtools'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { A11yAuditFixture } from './a11y-audit-fixture'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {import.meta.env.DEV && <A11yAuditFixture />}
    <App />
    <TanStackDevtools plugins={[a11yDevtoolsPlugin()]} />
  </StrictMode>,
)
