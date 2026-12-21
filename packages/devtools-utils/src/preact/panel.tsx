/** @jsxImportSource preact */

import { useEffect, useRef } from 'preact/hooks'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

export interface DevtoolsPanelProps extends TanStackDevtoolsPluginProps {}

/**
 * Creates a Preact component that dynamically imports and mounts a devtools panel. SSR friendly.
 * @param devtoolsPackageName The name of the devtools package to be imported, e.g., '@tanstack/devtools-preact'
 * @param importName The name of the export to be imported from the devtools package (e.g., 'default' or 'DevtoolsCore')
 * @returns A Preact component that mounts the devtools
 * @example
 * ```tsx
 * // if the export is default
 * const [PreactDevtoolsPanel, NoOpPreactDevtoolsPanel] = createPreactPanel('@tanstack/devtools-preact')
 * ```
 *
 * @example
 * ```tsx
 * // if the export is named differently
 * const [PreactDevtoolsPanel, NoOpPreactDevtoolsPanel] = createPreactPanel('@tanstack/devtools-preact', 'DevtoolsCore')
 * ```
 */
export function createPreactPanel<
  TComponentProps extends DevtoolsPanelProps,
  TCoreDevtoolsClass extends {
    mount: (el: HTMLElement, props: TanStackDevtoolsPluginProps) => void
    unmount: () => void
  },
>(CoreClass: new () => TCoreDevtoolsClass) {
  function Panel(props: TComponentProps) {
    const devToolRef = useRef<HTMLDivElement>(null)
    const devtools = useRef<TCoreDevtoolsClass | null>(null)
    // The host often re-renders the panel with a new props object holding the
    // same values. Keep the previous object unless a value changed, so the core
    // is remounted only for real changes such as the theme or open state.
    // Preact has no concurrent rendering, so updating a ref during render is
    // safe and avoids the extra render a state update would cause.
    const coreProps = useRef(props)
    if (
      coreProps.current !== props &&
      !haveSameValues(coreProps.current, props)
    ) {
      coreProps.current = props
    }
    const currentProps = coreProps.current
    useEffect(() => {
      if (devtools.current) return
      devtools.current = new CoreClass()
      // Preact 11 clears the ref before this effect's cleanup runs.
      const el = devToolRef.current

      if (el) {
        devtools.current.mount(el, currentProps)
      }

      return () => {
        if (el) {
          devtools.current?.unmount()
          devtools.current = null
        }
      }
    }, [currentProps])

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
