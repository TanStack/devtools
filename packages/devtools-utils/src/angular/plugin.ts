import type { Type } from '@angular/core'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

/**
 * The inputs a plugin receives: the plugin props, such as `theme`, merged with its own inputs.
 */
export interface DevtoolsPluginProps extends TanStackDevtoolsPluginProps {
  [key: string]: any
}

/**
 * What the `render` function of a plugin can return: a component, or a function that fills
 * `hostElement` itself and returns its cleanup. `inputs` reads signals, so an `effect` that calls
 * it runs again when the inputs change. With `null` the pane stays empty.
 * @template TInputs - The type of the inputs the plugin receives.
 */
export type TanStackDevtoolsAngularPluginRenderFn<
  TInputs extends DevtoolsPluginProps,
> =
  | ((inputs: () => TInputs, hostElement: HTMLElement) => () => void)
  | Type<unknown>
  | null

/**
 * What a plugin renders in its pane: a component, or a function that returns one or loads it with a
 * dynamic import. Write the function as an arrow function, since a plain `function` is taken for a
 * component class. With `null` the pane stays empty.
 * @template T - The type of the inputs the plugin receives.
 */
export type TanStackDevtoolsAngularPluginRender<
  T extends DevtoolsPluginProps,
> =
  | null
  | Type<any>
  | (() =>
      | TanStackDevtoolsAngularPluginRenderFn<T>
      | Promise<TanStackDevtoolsAngularPluginRenderFn<T>>)

type AngularPlugin<T extends DevtoolsPluginProps> = (
  inputs?: T | (() => T),
) => {
  name: string
  id?: string
  defaultOpen?: boolean
  render: TanStackDevtoolsAngularPluginRender<T>
  inputs?: T | (() => T)
}

/**
 * Creates an Angular devtools plugin, and a no-op version of it for production.
 * @param options - What to render in the pane, and the details of the plugin.
 * @returns Two functions that take extra inputs and return a plugin: one that renders `render`, and
 * one with the same name and ID that renders nothing.
 * @see {@link createAngularPanel} to create the `render` from a devtools core.
 * @example
 * ```ts
 * import { createAngularPlugin } from '@tanstack/devtools-utils/angular'
 * import { MyStorePanel } from './my-store-panel.component'
 *
 * const [MyPlugin, NoOpPlugin] = createAngularPlugin({
 *   name: 'My Store',
 *   render: MyStorePanel,
 * })
 * ```
 */
export function createAngularPlugin<T extends DevtoolsPluginProps>({
  render,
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
   * The component rendered in the pane, or an arrow function that returns or loads it.
   */
  render: NonNullable<TanStackDevtoolsAngularPluginRender<T>>
}): readonly [AngularPlugin<T>, AngularPlugin<T>] {
  /**
   * Builds the plugin to pass to the `plugins` of the devtools.
   * @param inputs - Extra inputs, or a function that returns them and can read signals. They
   * override the plugin props of the same name.
   * @returns The plugin, which renders `render`.
   */
  function Plugin(inputs?: T | (() => T)) {
    return {
      ...config,
      render,
      inputs,
    }
  }

  /**
   * Builds the plugin that takes the place of `Plugin` in production.
   * @param _inputs - Unused.
   * @returns The plugin with the same details, which renders nothing.
   */
  function NoOpPlugin(_inputs?: T | (() => T)) {
    return {
      ...config,
      render: null,
    }
  }

  return [Plugin, NoOpPlugin] as const
}
