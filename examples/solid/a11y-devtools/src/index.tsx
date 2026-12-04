import { render } from '@solidjs/web'
import { a11yDevtoolsPlugin } from '@tanstack/devtools-a11y/solid'
// devtool imports
import { TanStackDevtools } from '@tanstack/solid-devtools'
import App from './app'

function Root() {
  return (
    <>
      <App />

      <TanStackDevtools plugins={[a11yDevtoolsPlugin()]} />
    </>
  )
}

render(() => <Root />, document.getElementById('root')!)
