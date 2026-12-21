import { useEffect, useRef, useState } from 'react'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

export interface DevtoolsPanelProps extends TanStackDevtoolsPluginProps {}

/**
 * Creates a React component that dynamically imports and mounts a devtools panel. SSR friendly.
 * @param devtoolsPackageName The name of the devtools package to be imported, e.g., '@tanstack/devtools-react'
 * @param importName The name of the export to be imported from the devtools package (e.g., 'default' or 'DevtoolsCore')
 * @returns A React component that mounts the devtools
 * @example
 * ```tsx
 * // if the export is default
 * const [ReactDevtoolsPanel, NoOpReactDevtoolsPanel] = createReactPanel('@tanstack/devtools-react')
 * ```
 *
 * @example
 * ```tsx
 * // if the export is named differently
 * const [ReactDevtoolsPanel, NoOpReactDevtoolsPanel] = createReactPanel('@tanstack/devtools-react', 'DevtoolsCore')
 * ```
 */
export function createReactPanel<
  TComponentProps extends TanStackDevtoolsPluginProps,
  TCoreDevtoolsClass extends {
    mount: (el: HTMLElement, props: TanStackDevtoolsPluginProps) => void
    unmount: () => void
  },
>(CoreClass: new () => TCoreDevtoolsClass) {
  function Panel(props: TComponentProps) {
    const devToolRef = useRef<HTMLDivElement>(null)
    // The host often re-renders the panel with a new props object holding the
    // same values. Keep the previous object unless a value changed, so the core
    // is remounted only for real changes such as the theme or open state.
    const [coreProps, setCoreProps] = useState(props)
    if (coreProps !== props && !haveSameValues(coreProps, props)) {
      setCoreProps(props)
    }

    useEffect(() => {
      const el = devToolRef.current
      if (!el) return

      const devtools = new CoreClass()
      devtools.mount(el, coreProps)

      // React can detach the ref before running this cleanup.
      return () => {
        devtools.unmount()
      }
    }, [coreProps])

    return <div style={{ height: '100%' }} ref={devToolRef} />
  }

  function NoOpPanel(_props: TComponentProps) {
    return <></>
  }
  return [Panel, NoOpPanel] as const
}

function haveSameValues(a: object, b: object) {
  const prev = a as Record<string, unknown>
  const next = b as Record<string, unknown>
  const keys = Object.keys(next)
  return (
    keys.length === Object.keys(prev).length &&
    keys.every(
      (key) => Object.hasOwn(prev, key) && Object.is(prev[key], next[key]),
    )
  )
}
