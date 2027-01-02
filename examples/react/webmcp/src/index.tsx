import { createRoot } from 'react-dom/client'
import { WebMcpProof } from './webmcp-proof'
import './example.css'

function App() {
  return (
    <main className="example-shell">
      <header className="example-header">
        <p className="example-eyebrow">TanStack Devtools</p>
        <h1>React WebMCP example</h1>
        <p>
          Register a development-only tool for an agent in the browser, run it,
          and remove it again.
        </p>
      </header>
      <WebMcpProof />
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
