/** @jsxImportSource preact */

import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { JSX } from 'preact'
import type { DevtoolsPanelProps } from './panel'

/**
 * Creates a devtools plugin from a Preact component, and a no-op version of it for production.
 * @param options - The component to render in the pane, and the details of the plugin.
 * @returns Two functions that return a plugin: one that renders `Component`, and one with the same
 * name and ID that renders nothing.
 * @see {@link createPreactPanel} to create the `Component` from a devtools core.
 * @example
 * ```tsx
 * import { createPreactPlugin } from '@tanstack/devtools-utils/preact'
 *
 * const [MyPlugin, NoOpPlugin] = createPreactPlugin({
 *   name: 'My Store',
 *   Component: ({ theme }) => <MyStorePanel theme={theme} />,
 * })
 *
 * const ActivePlugin =
 *   process.env.NODE_ENV === 'development' ? MyPlugin : NoOpPlugin
 * ```
 */
export function createPreactPlugin({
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
   * The component rendered in the pane. It receives the plugin props, such as `theme`.
   */
  Component: (props: DevtoolsPanelProps) => JSX.Element
}) {
  /**
   * Builds the plugin to pass to the `plugins` of the devtools.
   * @returns The plugin, which renders `Component` with the current plugin props.
   */
  function Plugin() {
    return {
      ...config,
      render: (_el: HTMLElement, props: TanStackDevtoolsPluginProps) => (
        <Component {...props} />
      ),
    }
  }
  /**
   * Builds the plugin that takes the place of `Plugin` in production.
   * @returns The plugin with the same details, which renders an empty fragment.
   */
  function NoOpPlugin() {
    return {
      ...config,
      render: (_el: HTMLElement, _props: TanStackDevtoolsPluginProps) => <></>,
    }
  }
  return [Plugin, NoOpPlugin] as const
}
