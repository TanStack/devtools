/** @jsxImportSource @solidjs/web - we use Solid.js as JSX here */

import { onSettled } from 'solid-js'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { ClassType } from './class'

/**
 * The props accepted by the panels of {@link createSolidPanel}: the theme, and whether the devtools
 * and the pane are shown.
 */
export interface DevtoolsPanelProps extends TanStackDevtoolsPluginProps {}

/**
 * Creates a Solid component that mounts a class-based devtools core into a `<div>` once it has
 * settled, and unmounts it with the component.
 *
 * The core gets the props object as it is, and its `update` method is not called. To follow
 * changes, the core has to read reactive props, as one built with `constructCoreClass` does.
 * @param CoreClass - The class of the devtools core, built with `constructCoreClass`.
 * @returns The panel component, and a no-op component that renders nothing, for production.
 * @see {@link createSolidPlugin} to turn the panel into a plugin.
 * @example
 * ```tsx
 * import { createSolidPanel, createSolidPlugin } from '@tanstack/devtools-utils/solid'
 *
 * const [MyPanel, NoOpPanel] = createSolidPanel(MyDevtoolsCore)
 *
 * const [MyPlugin, NoOpPlugin] = createSolidPlugin({
 *   name: 'My Store',
 *   Component: MyPanel,
 * })
 * ```
 */
export function createSolidPanel<TComponentProps extends DevtoolsPanelProps>(
  CoreClass: ClassType,
) {
  /**
   * Hosts the core, which is created together with the component.
   * @param props - The plugin props to hand to the core.
   * @returns The `<div>` the core is mounted into.
   */
  function Panel(props: TComponentProps) {
    let devToolRef: HTMLDivElement | undefined
    const devtools = new CoreClass()
    onSettled(() => {
      if (devToolRef) {
        devtools.mount(devToolRef, props)
      }
      return () => devtools.unmount()
    })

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
