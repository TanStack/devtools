import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { createReactPanel } from '../../src/react/panel'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

describe('createReactPanel', () => {
  it('unmounts the core after React detaches the panel ref', () => {
    const mount =
      vi.fn<(el: HTMLElement, props: TanStackDevtoolsPluginProps) => void>()
    const unmount = vi.fn<() => void>()
    const [Panel] = createReactPanel(
      class {
        mount = mount
        unmount = unmount
      },
    )
    const root = createRoot(document.createElement('div'))
    flushSync(() => root.render(<Panel theme="dark" devtoolsOpen />))
    expect(mount).toHaveBeenCalledTimes(1)
    root.unmount()
    expect(unmount).toHaveBeenCalledTimes(1)
  })
})
