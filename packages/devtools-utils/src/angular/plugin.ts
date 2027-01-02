import type { InputSignalWithTransform, Type } from '@angular/core'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { CheckedProps, CustomProps, Simplify } from '../plugin-props'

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

declare const expected: unique symbol

/**
 * Marks the types that TypeScript adds to what `render` loads only because it expects them there.
 */
interface Expected {
  [expected]?: never
}

/**
 * What a `render` function can load. This is {@link TanStackDevtoolsAngularPluginRenderFn} for any
 * actual `TInputs`. While TypeScript infers `TInputs`, it types the callback of a `.then()` in
 * `render` with `never` in its place, which would leave an `inputs: () => never` in the loaded type
 * that no plugin accepts. The types it expects then also end up in the loaded type, next to the one
 * of the component, so they are marked as {@link Expected}.
 */
type LoadedRenderFn<TInputs extends DevtoolsPluginProps> = [TInputs] extends [
  never,
]
  ? | ((
        | {
            // The parameters of a method are not checked strictly, so a generic function can still
            // load a render function with its own inputs.
            // oxlint-disable-next-line typescript/method-signature-style
            render(
              inputs: () => DevtoolsPluginProps,
              hostElement: HTMLElement,
            ): () => void
          }['render']
        | NonNullable<ComponentResult>
      ) &
        Expected)
    | null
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

/**
 * The names of the signal inputs in `TInstance`, the instance type of a component: the ones declared
 * with `input()`, `input.required()` or `model()`. A property of type `any` is not one of them.
 */
type SignalInputName<TInstance> = {
  [TKey in keyof TInstance]-?: unknown extends TInstance[TKey]
    ? never
    : TInstance[TKey] extends InputSignalWithTransform<any, any>
      ? TKey
      : never
}[keyof TInstance]

/**
 * The instance type of a component that `render` provides, `TRendered`, or `unknown` if its inputs
 * are not known: when it has no signal input, since an `@Input()` has the type of any other
 * property, or when it is not a component.
 */
type RenderedInstance<TRendered> = TRendered extends null
  ? never
  : keyof Expected extends keyof TRendered
    ? never
    : TRendered extends Type<infer TInstance>
      ? [SignalInputName<TInstance>] extends [never]
        ? unknown
        : TInstance
      : TRendered extends DefaultExport<infer TComponent>
        ? RenderedInstance<TComponent>
        : unknown

/**
 * `RenderedInstance` for the `render` of a plugin, `TRender`. It is also `unknown` when one of the
 * components that `render` can provide is not known.
 */
type ComponentInstance<TRender> =
  TRender extends Type<any>
    ? RenderedInstance<TRender>
    : TRender extends () => infer TRendered
      ? RenderedInstance<Awaited<TRendered>>
      : unknown

/**
 * An index signature for a component with `protected` or `private` properties, which can be inputs
 * too. `keyof` leaves them out, so their names are not known, but a copy of the type without them is
 * not assignable to it.
 */
type HiddenInputs<TInstance> = [Simplify<TInstance>] extends [TInstance]
  ? {}
  : { [key: string]: any }

/**
 * The inputs of a component with the instance type `TInstance`. They are all optional, since
 * `input.required()` has the same type as `input()` with an initial value. The other properties
 * accept any value, since they can be an `@Input()` with a `transform`. Other inputs are only
 * accepted with {@link HiddenInputs}.
 */
type ComponentInputs<TInstance> = TInstance extends unknown
  ? HiddenInputs<TInstance> & {
      [
        TKey in Exclude<keyof TInstance, keyof TanStackDevtoolsPluginProps>
      ]?: TKey extends SignalInputName<TInstance>
        ? SignalInputValue<TInstance[TKey]>
        : any
    } & {
      [
        TKey in keyof TanStackDevtoolsPluginProps
      ]: TKey extends SignalInputName<TInstance>
        ? SignalInputValue<TInstance[TKey]>
        : TanStackDevtoolsPluginProps[TKey]
    }
  : never

/**
 * The type of the values passed to a signal input, before its `transform`.
 */
type SignalInputValue<TInput> =
  TInput extends InputSignalWithTransform<any, infer TValue> ? TValue : never

/**
 * The inputs a plugin receives: the ones of the component with the instance type `TInstance`, or `T`
 * if it is not known. `TInstance` is `never` when `render` provides no component at all.
 */
type ReceivedInputs<T, TInstance> = [TInstance] extends [never]
  ? T
  : unknown extends TInstance
    ? T
    : ComponentInputs<TInstance>

type PluginInputs<T> = CustomProps<T> | (() => CustomProps<T>)

/**
 * `CheckedProps` as a single object type. TypeScript does not report a misspelled input in what a
 * function returns when its expected type is an intersection.
 */
type CheckedInputs<T, TPassed> = T extends unknown
  ? Simplify<CheckedProps<T, TPassed>>
  : never

type InputsFn = (...args: any) => unknown

/**
 * `PluginInputs` with `CheckedInputs`, for the argument passed to a plugin, `TPassed`. A function is
 * only compared with a function, since the index signature of `T` would accept it as an object and
 * leave what it returns unchecked. The first condition lets TypeScript infer `TPassed` from the
 * whole argument, and is only true when there is no argument to infer it from.
 */
type PassedInputs<T, TPassed> = unknown extends TPassed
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
type PluginArgs<T, TPassed> =
  {} extends CustomProps<T>
    ? [inputs?: PassedInputs<T, TPassed>]
    : [inputs: PassedInputs<T, TPassed>]

/**
 * The type of `Plugin` and `NoOpPlugin`. The `render` of the plugin they return takes any inputs, as
 * the devtools accept it: the ones declared in `T` are already checked when `inputs` is passed.
 */
type AngularPlugin<T> = <TPassed>(...args: PluginArgs<T, TPassed>) => {
  name: string
  id?: string
  defaultOpen?: boolean
  render: TanStackDevtoolsAngularPluginRender<DevtoolsPluginProps>
  inputs?: PluginInputs<T>
}

/**
 * The type of the plugins created with `T` and `render`, `TRender`. It only keeps the inputs of the
 * component and not its type, since a declaration file cannot contain the type of a class declared
 * in a function when it has `protected` or `private` properties. TypeScript cannot relate the
 * inputs of the component to `T` before both are known, so `createAngularPlugin` asserts it.
 */
type CreatedPlugin<T, TRender> = AngularPlugin<
  ReceivedInputs<T, ComponentInstance<TRender>>
>

/**
 * Creates an Angular devtools plugin, and a no-op version of it for production.
 *
 * The inputs that the returned functions take are inferred from the signal inputs of the component.
 * They are all optional, since the type of an input does not tell whether it is required. Declare
 * them in the type argument to require them, or to pass an input with an alias.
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
export function createAngularPlugin<
  T extends DevtoolsPluginProps,
  TRender = unknown,
>({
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
  render: NonNullable<TanStackDevtoolsAngularPluginRender<T>> & TRender
}): readonly [CreatedPlugin<T, TRender>, CreatedPlugin<T, TRender>] {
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

  return [Plugin, NoOpPlugin] as readonly [
    CreatedPlugin<T, TRender>,
    CreatedPlugin<T, TRender>,
  ]
}
