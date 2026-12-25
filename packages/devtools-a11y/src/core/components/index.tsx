/** @jsxImportSource @solidjs/web */

import { ThemeContextProvider } from '@tanstack/devtools-ui'
import { AllyProvider } from '../contexts/allyContext'
import { Shell } from './Shell'
import type { TanStackDevtoolsTheme } from '@tanstack/devtools-ui'

interface DevtoolsProps {
  theme: TanStackDevtoolsTheme
  devtoolsOpen: boolean
  /** `false` while another plugin tab of the same group is shown. */
  visible?: boolean
}

/**
 * Renders the accessibility panel with its theme and audit state. `A11yDevtoolsCore` loads it when
 * it is mounted.
 * @param props - The theme, and whether the devtools are open and the panel is shown.
 * @returns The panel inside its providers.
 */
export default function Devtools(props: DevtoolsProps) {
  return (
    <ThemeContextProvider theme={props.theme}>
      <AllyProvider devtoolsOpen={props.devtoolsOpen} visible={props.visible}>
        <Shell />
      </AllyProvider>
    </ThemeContextProvider>
  )
}
