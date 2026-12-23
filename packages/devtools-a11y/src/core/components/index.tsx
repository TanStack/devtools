/** @jsxImportSource @solidjs/web */

import { ThemeContextProvider } from '@tanstack/devtools-ui'
import { AllyProvider } from '../contexts/allyContext'
import { Shell } from './Shell'
import type { TanStackDevtoolsTheme } from '@tanstack/devtools-ui'

interface DevtoolsProps {
  theme: TanStackDevtoolsTheme
  devtoolsOpen: boolean
}

export default function Devtools(props: DevtoolsProps) {
  return (
    <ThemeContextProvider theme={props.theme}>
      <AllyProvider devtoolsOpen={props.devtoolsOpen}>
        <Shell />
      </AllyProvider>
    </ThemeContextProvider>
  )
}
