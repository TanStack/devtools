import NoOp from './NoOp.svelte'
import type { Component } from 'svelte'
import type { CustomProps, PluginArgs } from '../plugin-props'

// The component has no bindings (`''`), as in the types of a `.svelte` file. The default, `string`,
// does not satisfy the constraint of that parameter when TypeScript writes it into the declarations
// of a package that exports a plugin or a panel (TS2344).
type SveltePlugin<TComponentProps extends Record<string, any>> = <TPassedProps>(
  ...args: PluginArgs<TComponentProps, TPassedProps>
) => {
  name: string
  id?: string
  defaultOpen?: boolean
  component: Component<TComponentProps, {}, ''>
  props: CustomProps<TComponentProps> | undefined
}

/**
 * Creates a devtools plugin from a Svelte component, and a no-op version of it for production.
 * @param options - The component to render in the pane, and the details of the plugin.
 * @returns Two functions that take extra props for the component and return a plugin: one that
 * renders `Component`, and one with the same name and ID that renders nothing. The props can be left
 * out when none of them is required.
 * @see {@link createSveltePanel} to create the `Component` from a devtools core.
 * @example
 * ```ts
 * import { createSveltePlugin } from '@tanstack/devtools-utils/svelte'
 * import MyStorePanel from './MyStorePanel.svelte'
 *
 * const [MyPlugin, NoOpPlugin] = createSveltePlugin({
 *   name: 'My Store',
 *   Component: MyStorePanel,
 * })
 * ```
 */
export function createSveltePlugin<
  TComponentProps extends Record<string, any>,
>({
  Component,
  ...config
}: {
  /**
   * The name shown as the title of the plugin.
   */
  name: string
  /**
   * The unique ID of the plugin. If omitted, the devtools make one from `name` and the position of
   * the plugin in the list.
   */
  id?: string
  /**
   * Set this to `true` to open the plugin when the devtools load with no plugin open. A plugin that
   * is the only one opens either way.
   * @defaultValue false
   */
  defaultOpen?: boolean
  /**
   * The component rendered in the pane. It receives the plugin props, such as `theme`, merged with
   * the extra props.
   */
  Component: Component<TComponentProps>
}): readonly [SveltePlugin<TComponentProps>, SveltePlugin<TComponentProps>] {
  /**
   * Builds the plugin to pass to the `plugins` of the devtools.
   * @param props - Extra props for the component. They override the plugin props of the same name.
   * @returns The plugin, which renders `Component`.
   */
  function Plugin(props?: CustomProps<TComponentProps>) {
    return {
      ...config,
      // The devtools only pass props to it, so its bindings do not matter.
      component: Component as Component<TComponentProps, {}, ''>,
      props,
    }
  }

  /**
   * Builds the plugin that takes the place of `Plugin` in production.
   * @param props - Kept on the plugin, so that both have the same type.
   * @returns The plugin with the same details, which renders nothing.
   */
  function NoOpPlugin(props?: CustomProps<TComponentProps>) {
    return {
      ...config,
      component: NoOp,
      props,
    }
  }

  return [Plugin, NoOpPlugin] as const
}
