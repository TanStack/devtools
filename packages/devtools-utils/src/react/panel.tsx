import { useEffect, useRef, useState } from 'react'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

/**
 * The props accepted by the panels of {@link createReactPanel}: the theme, and whether the devtools
 * and the pane are shown.
 */
export interface DevtoolsPanelProps extends TanStackDevtoolsPluginProps {}

/**
 * Creates a React component that mounts a class-based devtools core into a `<div>`, and unmounts it
 * with the component. The core is only created in an effect, so the component can render on the
 * server.
 *
 * When a prop changes, the props go to the `update` method of the core, which keeps its state. A
 * core without `update`, or one that returns `false` from it, is unmounted, and a new one is
 * mounted.
 * @param CoreClass - The class of the devtools core. It is constructed without arguments.
 * @returns The panel component, and a no-op component that renders nothing, for production.
 * @see {@link createReactPlugin} to turn the panel into a plugin.
 * @example
 * ```tsx
 * import { createReactPanel, createReactPlugin } from '@tanstack/devtools-utils/react'
 *
 * const [MyPanel, NoOpPanel] = createReactPanel(MyDevtoolsCore)
 *
 * const [MyPlugin, NoOpPlugin] = createReactPlugin({
 *   name: 'My Store',
 *   Component: MyPanel,
 * })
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
  /**
   * Hosts the core, and passes on its props when one of their values changes.
   * @param props - The plugin props to hand to the core.
   * @returns The `<div>` the core is mounted into.
   */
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

  /**
   * Takes the place of `Panel` in production, so the core is never created.
   * @param _props - Unused.
   * @returns An empty fragment.
   */
  function NoOpPanel(_props: TComponentProps) {
    return <></>
  }
  return [Panel, NoOpPanel] as const
}

/**
 * Checks whether two objects have the same keys with identical values, compared with `Object.is`.
 * @param a - The previous props.
 * @param b - The next props.
 * @returns `true` if no value changed.
 */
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
