import type { Type } from '@angular/core'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

/**
 * The inputs a plugin receives: the plugin props, such as `theme`, merged with its own inputs.
 */
export interface DevtoolsPluginProps extends TanStackDevtoolsPluginProps {
  [key: string]: any
}

interface DefaultExport<T> {
  /**
   * Default exports are bound under the name `"default"`, per the ES Module spec:
   * https://tc39.es/ecma262/#table-export-forms-mapping-to-exportentry-records
   */
  default: T
}

type ComponentResult =
  | DefaultExport<Type<unknown> | null>
  | Type<unknown>
  | null

/**
 * What the `render` function of a plugin can return: a component, a module with a component as its
 * default export, or a function that fills `hostElement` itself and returns its cleanup. `inputs`
 * reads signals, so an `effect` that calls it runs again when the inputs change. With `null` the
 * pane stays empty.
 * @template TInputs - The type of the inputs the plugin receives.
 */
export type TanStackDevtoolsAngularPluginRenderFn<
  TInputs extends DevtoolsPluginProps,
> =
  | ((inputs: () => TInputs, hostElement: HTMLElement) => () => void)
  | ComponentResult

/**
 * What a `render` function can load. This is {@link TanStackDevtoolsAngularPluginRenderFn} for any
 * actual `TInputs`. While TypeScript infers `TInputs`, it types the callback of a `.then()` in
 * `render` with `never` in its place, which would leave an `inputs: () => never` in the loaded type
 * that no plugin accepts.
 */
type LoadedRenderFn<TInputs extends DevtoolsPluginProps> = [TInputs] extends [
  never,
]
  ? | {
        // The parameters of a method are not checked strictly, so a generic function can still load
        // a render function with its own inputs.
        // oxlint-disable-next-line typescript/method-signature-style
        render(
          inputs: () => DevtoolsPluginProps,
          hostElement: HTMLElement,
        ): () => void
      }['render']
    | ComponentResult
  : TanStackDevtoolsAngularPluginRenderFn<TInputs>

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
      | Promise<LoadedRenderFn<T>>)

type Simplify<T> = { [TKey in keyof T]: T[TKey] }

/**
 * `TKey` if it is a plugin prop that the devtools pass with a value `T` accepts.
 */
type AcceptedPluginProp<
  T,
  TKey extends keyof T,
> = TKey extends keyof TanStackDevtoolsPluginProps
  ? TanStackDevtoolsPluginProps[TKey] extends T[TKey]
    ? TKey
    : never
  : never

/**
 * The plugin props in `T` that do not accept the value the devtools pass. They are collected as keys
 * first, since `-?` on the props would also remove `undefined` from their values.
 */
type RejectedPluginProp<T> = Extract<
  keyof {
    [
      TKey in keyof T as Exclude<
        Extract<TKey, keyof TanStackDevtoolsPluginProps>,
        AcceptedPluginProp<T, TKey>
      >
    ]: TKey
  },
  keyof T
>

/**
 * The inputs passed to a plugin: the ones declared in `T`, with the plugin props optional since the
 * devtools already pass them. A plugin prop that `T` does not accept as the devtools pass it, such
 * as `theme: 'dark'`, is required, since it must be overridden. The keys are remapped instead of
 * using `Omit`, which would drop the known keys of `T` because of its index signature.
 */
type CustomInputs<T extends DevtoolsPluginProps> = T extends unknown
  ? Simplify<
      {
        [
          TKey in keyof T as Exclude<TKey, keyof TanStackDevtoolsPluginProps>
        ]: T[TKey]
      } & {
        [TKey in keyof T as AcceptedPluginProp<T, TKey>]?: T[TKey]
      } & {
        [TKey in RejectedPluginProp<T>]: T[TKey]
      }
    >
  : never

type PluginInputs<T extends DevtoolsPluginProps> =
  | CustomInputs<T>
  | (() => CustomInputs<T>)

/**
 * The plugin props that `T` does not accept as `undefined`.
 */
type DefinedPluginProp<T> = {
  [TKey in keyof TanStackDevtoolsPluginProps]-?: TKey extends keyof T
    ? undefined extends T[TKey]
      ? never
      : TKey
    : never
}[keyof TanStackDevtoolsPluginProps] &
  keyof T

/**
 * The plugin props that `TPassed` can set to `undefined` although `T` does not accept it. Only the
 * members of `TPassed` that are meant for `T` are checked. A prop that is optional and never has a
 * value is ignored, since TypeScript adds such props when it unites object literals, as in
 * `condition ? { theme: 'dark' } : {}`. So is a prop of type `any`, such as the ones of a
 * `Record<string, any>`.
 */
type UndefinedPluginProp<T extends DevtoolsPluginProps, TPassed> =
  TPassed extends CustomInputs<T>
    ? {
        [
          TKey in keyof TPassed & DefinedPluginProp<T>
        ]-?: unknown extends TPassed[TKey]
          ? never
          : undefined extends TPassed[TKey]
            ? Pick<TPassed, TKey> extends { [TPassedKey in TKey]?: undefined }
              ? {} extends Pick<TPassed, TKey>
                ? never
                : TKey
              : TKey
            : never
      }[keyof TPassed & DefinedPluginProp<T>]
    : never

/**
 * `CustomInputs`, without an `undefined` plugin prop in the inputs passed to a plugin, `TPassed`,
 * unless `T` accepts it. An optional prop also accepts an explicit `undefined`, which would override
 * the value the devtools pass. Each member of a union is checked on its own.
 */
type CheckedInputs<T extends DevtoolsPluginProps, TPassed> = T extends unknown
  ? CustomInputs<T> & {
      [TKey in UndefinedPluginProp<T, TPassed>]: T[TKey]
    }
  : never

type InputsFn = (...args: any) => unknown

/**
 * `PluginInputs` with `CheckedInputs`, for the argument passed to a plugin, `TPassed`. A function is
 * only compared with a function, since the index signature of `T` would accept it as an object and
 * leave what it returns unchecked. The first condition lets TypeScript infer `TPassed` from the
 * whole argument, and is only true when there is no argument to infer it from.
 */
type PassedInputs<
  T extends DevtoolsPluginProps,
  TPassed,
> = unknown extends TPassed
  ? PluginInputs<T> & TPassed
  : | ([Exclude<TPassed, InputsFn>] extends [never]
        ? never
        : CheckedInputs<T, Exclude<TPassed, InputsFn>>)
    | ([Extract<TPassed, InputsFn>] extends [never]
        ? never
        : () => CheckedInputs<T, ReturnType<Extract<TPassed, InputsFn>>>)

/**
 * The arguments of a plugin: `inputs` can only be left out when none of them is required.
 */
type PluginArgs<T extends DevtoolsPluginProps, TPassed> =
  {} extends CustomInputs<T>
    ? [inputs?: PassedInputs<T, TPassed>]
    : [inputs: PassedInputs<T, TPassed>]

/**
 * The type of `Plugin` and `NoOpPlugin`. The `render` of the plugin they return takes any inputs, as
 * the devtools accept it: the ones declared in `T` are already checked when `inputs` is passed.
 */
type AngularPlugin<T extends DevtoolsPluginProps> = <TPassed>(
  ...args: PluginArgs<T, TPassed>
) => {
  name: string
  id?: string
  defaultOpen?: boolean
  render: TanStackDevtoolsAngularPluginRender<DevtoolsPluginProps>
  inputs?: PluginInputs<T>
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
  function Plugin(inputs?: PluginInputs<T>) {
    return {
      ...config,
      render:
        render as TanStackDevtoolsAngularPluginRender<DevtoolsPluginProps>,
      inputs,
    }
  }

  /**
   * Builds the plugin that takes the place of `Plugin` in production.
   * @param _inputs - Unused.
   * @returns The plugin with the same details, which renders nothing.
   */
  function NoOpPlugin(_inputs?: PluginInputs<T>) {
    return {
      ...config,
      render: null,
    }
  }

  return [Plugin, NoOpPlugin] as const
}
