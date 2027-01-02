/** @jsxImportSource preact */

import { useEffect, useRef } from 'preact/hooks'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
// The return types are written out with `JSX`. The bundled declarations would otherwise name them
// `preact.JSX.Element`, which TypeScript copies into the declarations of other packages as the global
// `preact`, without an import.
import type { JSX } from 'preact'
import type { CorePanel } from '../core-panel'

/**
 * The props accepted by the panels of {@link createPreactPanel}: the theme, and whether the
 * devtools and the pane are shown.
 */
export interface DevtoolsPanelProps extends TanStackDevtoolsPluginProps {}

/**
 * Creates a Preact component that mounts a class-based devtools core into a `<div>`, and unmounts
 * it with the component. The core is only created in an effect, so the component can render on the
 * server.
 *
 * When a prop changes, the props go to the `update` method of the core, which keeps its state. A
 * core without `update`, or one that returns `false` from it, is unmounted, and a new one is
 * mounted.
 * @param CoreClass - The class of the devtools core. It is constructed without arguments.
 * @returns The panel component, and a no-op component that renders nothing, for production.
 * @see {@link createPreactPlugin} to turn the panel into a plugin.
 * @example
 * ```tsx
 * import { createPreactPanel, createPreactPlugin } from '@tanstack/devtools-utils/preact'
 *
 * const [MyPanel, NoOpPanel] = createPreactPanel(MyDevtoolsCore)
 *
 * const [MyPlugin, NoOpPlugin] = createPreactPlugin({
 *   name: 'My Store',
 *   Component: MyPanel,
 * })
 * ```
 */
export function createPreactPanel<
  TComponentProps extends DevtoolsPanelProps,
  TCoreDevtoolsClass extends CorePanel,
>(CoreClass: new () => TCoreDevtoolsClass) {
  /**
   * Hosts the core, and passes on its props when one of their values changes.
   * @param props - The plugin props to hand to the core.
   * @returns The `<div>` the core is mounted into.
   */
  function Panel(props: TComponentProps): JSX.Element {
    const devToolRef = useRef<HTMLDivElement>(null)
    const devtools = useRef<TCoreDevtoolsClass | null>(null)
    // The host often re-renders the panel with a new props object holding the
    // same values. Keep the previous object unless a value changed, so the core
    // is updated only for real changes such as the theme or open state.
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
    // The props the core last received, through `mount` or `update`.
    const passedProps = useRef<TComponentProps | null>(null)

    useEffect(() => {
      // Preact 11 clears the ref before this effect's cleanup runs.
      const el = devToolRef.current
      if (!el) return

      const core = new CoreClass()
      devtools.current = core
      passedProps.current = coreProps.current
      core.mount(el, coreProps.current)

      return () => {
        // A failed `update` may have replaced the core mounted here.
        devtools.current?.unmount()
        devtools.current = null
        passedProps.current = null
      }
    }, [])

    useEffect(() => {
      const core = devtools.current
      const el = devToolRef.current
      if (!core || !el || passedProps.current === currentProps) return
      passedProps.current = currentProps

      // Pass the new props to the mounted core so it keeps its state. Mount a
      // new core when it cannot take them: it has no `update`, or `update`
      // returns `false` (for example, it is not mounted or failed to load).
      if (
        typeof core.update === 'function' &&
        core.update(currentProps) !== false
      ) {
        return
      }
      core.unmount()
      // Clear it first, so the cleanup does not unmount it again if the new
      // core fails to construct.
      devtools.current = null
      const next = new CoreClass()
      devtools.current = next
      next.mount(el, currentProps)
    }, [currentProps])

    return <div style={{ height: '100%' }} ref={devToolRef} />
  }

  /**
   * Takes the place of `Panel` in production, so the core is never created.
   * @param _props - Unused.
   * @returns An empty fragment.
   */
  function NoOpPanel(_props: TComponentProps): JSX.Element {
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
