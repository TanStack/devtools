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
    update?: (props: TanStackDevtoolsPluginProps) => boolean | void
  },
>(CoreClass: new () => TCoreDevtoolsClass) {
  function Panel(props: TComponentProps) {
    const devToolRef = useRef<HTMLDivElement>(null)
    const coreRef = useRef<TCoreDevtoolsClass | null>(null)
    // The host often re-renders the panel with a new props object holding the
    // same values. Keep the previous object unless a value changed, so the core
    // only gets real changes such as the theme or open state.
    const [coreProps, setCoreProps] = useState(props)
    if (coreProps !== props && !haveSameValues(coreProps, props)) {
      setCoreProps(props)
    }
    // The props the core was last given, read by the mount effect so that it
    // does not depend on them.
    const corePropsRef = useRef(coreProps)

    useEffect(() => {
      const el = devToolRef.current
      if (!el) return

      const devtools = new CoreClass()
      devtools.mount(el, corePropsRef.current)
      coreRef.current = devtools

      // React can detach the ref before running this cleanup, and the props
      // effect may have replaced the core.
      return () => {
        coreRef.current?.unmount()
        coreRef.current = null
      }
    }, [])

    useEffect(() => {
      if (corePropsRef.current === coreProps) return
      corePropsRef.current = coreProps

      const devtools = coreRef.current
      const el = devToolRef.current
      if (!devtools || !el) return

      // Pass the new props to the mounted core in place, so it keeps its state.
      // A core without `update`, or one that could not take the props, is
      // mounted again with them.
      if (
        typeof devtools.update === 'function' &&
        devtools.update(coreProps) !== false
      ) {
        return
      }
      devtools.unmount()
      coreRef.current = null
      const next = new CoreClass()
      next.mount(el, coreProps)
      coreRef.current = next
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
