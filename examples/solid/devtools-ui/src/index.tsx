import { render } from '@solidjs/web'
import { JsonTree, ThemeContextProvider } from '@tanstack/devtools-ui'
import { createEffect, createSignal } from 'solid-js'
import { QueryPanel } from './query-panel'
import { RouterPanel } from './router-panel'
import type { TanStackDevtoolsTheme } from '@tanstack/devtools-ui'
import './index.css'

const JsonTreeDate = {
  name: 'date format',
  value: { period: 'past', data: new Date() },
  isoValue: new Date().toISOString(),
}

const JsonTreePath = {
  name: 'path collapse',
  foo: { bar: 'foo' },
  test: [[], [['hi']]],
}

const darkThemeMq = window.matchMedia('(prefers-color-scheme: dark)')

function App() {
  const [theme, setTheme] = createSignal<TanStackDevtoolsTheme>(
    darkThemeMq.matches ? 'dark' : 'light',
  )

  createEffect(theme, (value) => {
    document.documentElement.setAttribute('data-theme', value)
  })

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }

  return (
    <div class="app-shell">
      <button type="button" class="theme-toggle" onClick={toggleTheme}>
        Toggle theme ({theme()})
      </button>

      <ThemeContextProvider theme={theme()}>
        <h1>Query cache</h1>
        <div class="panel-example query-example">
          <QueryPanel />
        </div>
        <h1>Router state</h1>
        <div class="panel-example">
          <RouterPanel />
        </div>

        <h1>Json tree - dates</h1>

        <div class="json-tree-container">
          <JsonTree
            value={JsonTreeDate}
            config={{ dateFormat: 'DD-MM-YYYY' }}
          />
        </div>

        <h1>Json tree - paths</h1>

        <div class="json-tree-container">
          <JsonTree value={JsonTreePath} collapsePaths={['foo']} />
        </div>
      </ThemeContextProvider>
    </div>
  )
}

const root = document.getElementById('root')
if (root) render(() => <App />, root)
