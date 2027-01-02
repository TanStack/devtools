import { a11yDevtoolsPlugin } from '@tanstack/devtools-a11y/preact'
import { TanStackDevtools } from '@tanstack/preact-devtools'
import { render } from 'preact'
import App from './App'

render(
  <>
    <App />

    <TanStackDevtools plugins={[a11yDevtoolsPlugin()]} />
  </>,
  document.getElementById('root')!,
)
