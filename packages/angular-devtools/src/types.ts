import type { Type } from '@angular/core'
import type {
  ClientEventBusConfig,
  TanStackDevtoolsConfig,
  TanStackDevtoolsPluginProps,
} from '@tanstack/devtools'

/**
 * Extra inputs for the component of a plugin. In a function, signals can be read, and the inputs
 * are updated when those signals change.
 */
export type TanStackDevtoolsAngularPluginInputs =
  | Record<string, any>
  | (() => Record<string, any>)

interface DefaultExport<T> {
  /**
   * Default exports are bound under the name `"default"`, per the ES Module spec:
   * https://tc39.es/ecma262/#table-export-forms-mapping-to-exportentry-records
   */
  default: T
}

/**
 * The inputs a plugin receives: the plugin props (`theme`, `devtoolsOpen` and `visible`) merged
 * with its own `inputs`.
 */
export interface TanStackDevtoolsAngularPluginInputProps extends TanStackDevtoolsPluginProps {
  [key: string]: any
}

/**
 * Renders a pane without an Angular component, by filling `hostElement` itself. It is called once
 * per pane, in an injection context. `inputs` reads signals, so an `effect` that calls it runs
 * again when the inputs change. The function it returns is called when the pane is removed.
 * @template TInputs - The type of the inputs the plugin receives.
 */
export type TanStackDevtoolsAngularFunctionalComponent<
  TInputs extends TanStackDevtoolsAngularPluginInputProps =
    TanStackDevtoolsAngularPluginInputProps,
> = (inputs: () => TInputs, hostElement: HTMLElement) => () => void

/**
 * What the `render` function of a plugin can return: a component, a module with a component as its
 * default export, or a {@link TanStackDevtoolsAngularFunctionalComponent}. With `null` the pane
 * stays empty.
 */
export type TanStackDevtoolsAngularPluginRenderFn =
  | TanStackDevtoolsAngularFunctionalComponent<TanStackDevtoolsAngularPluginInputProps>
  | DefaultExport<Type<unknown> | null>
  | Type<unknown>
  | null

/**
 * What a plugin renders in its pane: a component, or a function that returns one or loads it with a
 * dynamic import. Write the function as an arrow function, since a plain `function` is taken for a
 * component class. With `null` the pane stays empty.
 */
export type TanStackDevtoolsAngularPluginRender =
  | null
  | Type<any>
  | (() =>
      | TanStackDevtoolsAngularPluginRenderFn
      | Promise<TanStackDevtoolsAngularPluginRenderFn>)

/**
 * A plugin for `TanStackDevtools`, with its pane and title rendered by Angular.
 */
export type TanStackDevtoolsAngularPlugin = {
  /**
   * The unique ID of the plugin. If omitted, one is made from the position of the plugin in the
   * list, and from `name` if it is a string.
   */
  id?: string
  /**
   * The component rendered in the pane, or a function that returns or loads it. It receives the
   * plugin props (`theme`, `devtoolsOpen` and `visible`) merged with `inputs`.
   */
  render: TanStackDevtoolsAngularPluginRender
  /**
   * The title of the plugin: a string, or a component that receives `theme` and `devtoolsOpen`
   * merged with `inputs`.
   */
  name: string | Type<any>
  /**
   * Extra inputs for the components. They override the plugin props of the same name, and the ones
   * that a component does not declare are skipped.
   */
  inputs?: TanStackDevtoolsAngularPluginInputs
  /**
   * Set this to `true` to open the plugin when the devtools load with no plugin open. A plugin that
   * is the only one opens either way.
   * @defaultValue false
   */
  defaultOpen?: boolean
}

/**
 * The inputs accepted by `TanStackDevtools`.
 */
export interface TanStackDevtoolsAngularInit {
  /**
   * Array of plugins to be used in the devtools.
   * Each plugin should have a `render` that is an Angular component class or a function that
   * returns or loads one.
   * @example
   * ```ts
   * @Component({
   *   template: `<tanstack-devtools [plugins]="plugins" />`,
   *   imports: [TanStackDevtools],
   * })
   * class AppComponent {
   *   plugins: Array<TanStackDevtoolsAngularPlugin> = [
   *     { name: 'My Plugin', render: MyPluginComponent },
   *   ]
   * }
   * ```
   */
  plugins?: Array<TanStackDevtoolsAngularPlugin>
  /**
   * Configuration for the devtools shell. These configuration options are used to set the
   * initial state of the devtools when it is started for the first time. Afterwards,
   * the settings are persisted in local storage and changed through the settings panel.
   *
   * The function-valued options, `customTrigger` and `openSourceUrl`, are never
   * persisted, so they keep following the config after mount.
   * `hideInAutomation` is always read from this config, even if there are saved settings.
   */
  config?: Partial<TanStackDevtoolsConfig>
  /**
   * Configuration for the TanStack Devtools client event bus. It is read once, when the devtools
   * are created, so later changes have no effect.
   */
  eventBusConfig?: ClientEventBusConfig
}
