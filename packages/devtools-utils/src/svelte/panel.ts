import DevtoolsPanel from './DevtoolsPanel.svelte'
import NoOp from './NoOp.svelte'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { Component } from 'svelte'

/**
 * The props accepted by the panels of {@link createSveltePanel}: the theme, and whether the
 * devtools and the pane are shown.
 */
export interface DevtoolsPanelProps extends TanStackDevtoolsPluginProps {}

/**
 * Creates a Svelte component that mounts a class-based devtools core into a `<div>`, and unmounts
 * it with the component.
 *
 * When a prop changes, the props go to the `update` method of the core, which keeps its state. A
 * core without `update`, or one that returns `false` from it, is unmounted, and a new one is
 * mounted.
 * @param CoreClass - The class of the devtools core. It is constructed without arguments.
 * @returns The panel component, and a no-op component that renders nothing, for production.
 * @see {@link createSveltePlugin} to turn the panel into a plugin.
 * @example
 * ```ts
 * import { createSveltePanel, createSveltePlugin } from '@tanstack/devtools-utils/svelte'
 *
 * const [MyPanel, NoOpPanel] = createSveltePanel(MyDevtoolsCore)
 *
 * const [MyPlugin, NoOpPlugin] = createSveltePlugin({
 *   name: 'My Store',
 *   Component: MyPanel,
 * })
 * ```
 */
export function createSveltePanel<
  TComponentProps extends DevtoolsPanelProps,
  TCoreDevtoolsClass extends {
    mount: (el: HTMLElement, props: TComponentProps) => void
    unmount: () => void
    update?: (props: TComponentProps) => boolean | void
  },
>(
  CoreClass: new () => TCoreDevtoolsClass,
): [Component<TComponentProps>, Component<TComponentProps>] {
  const Panel: Component<TComponentProps> = (internals, props) =>
    DevtoolsPanel(internals, {
      CoreClass,
      pluginProps: props,
    })

  return [Panel, NoOp]
}
