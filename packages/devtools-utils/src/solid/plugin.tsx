/** @jsxImportSource @solidjs/web - we use Solid.js as JSX here */

import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { DevtoolsPanelProps } from './panel'

type Simplify<T> = { [TKey in keyof T]: T[TKey] }

/**
 * `TKey` if it is a plugin prop that the devtools pass with a value `TComponentProps` accepts.
 */
type AcceptedPluginProp<
  TComponentProps,
  TKey extends keyof TComponentProps,
> = TKey extends keyof TanStackDevtoolsPluginProps
  ? TanStackDevtoolsPluginProps[TKey] extends TComponentProps[TKey]
    ? TKey
    : never
  : never

/**
 * The plugin props that `TComponentProps` does not accept as the devtools pass them. They are looked
 * up from the plugin props, so that the ones only covered by an index signature are checked too.
 */
type RejectedPluginProp<TComponentProps> = {
  [
    TKey in keyof TanStackDevtoolsPluginProps
  ]-?: TKey extends keyof TComponentProps
    ? TanStackDevtoolsPluginProps[TKey] extends TComponentProps[TKey]
      ? never
      : TKey
    : never
}[keyof TanStackDevtoolsPluginProps] &
  keyof TComponentProps

/**
 * The props passed to a plugin: the ones of the component, with the plugin props optional since the
 * devtools already pass them. A plugin prop that the component does not accept as the devtools pass
 * it, such as `theme: 'dark'`, is required, since it must be overridden. The keys are remapped
 * instead of using `Omit`, which would drop the known keys of a type with an index signature.
 */
type CustomProps<TComponentProps> = TComponentProps extends unknown
  ? Simplify<
      {
        [
          TKey in keyof TComponentProps as Exclude<
            TKey,
            keyof TanStackDevtoolsPluginProps
          >
        ]: TComponentProps[TKey]
      } & {
        [
          TKey in keyof TComponentProps as AcceptedPluginProp<
            TComponentProps,
            TKey
          >
        ]?: TComponentProps[TKey]
      } & {
        [TKey in RejectedPluginProp<TComponentProps>]: TComponentProps[TKey]
      }
    >
  : never

/**
 * The type of `TKey` in `TComponentProps`, or in each member of a union that has it.
 */
type PropType<TComponentProps, TKey> = TComponentProps extends unknown
  ? TKey extends keyof TComponentProps
    ? TComponentProps[TKey]
    : never
  : never

/**
 * The plugin props that `TComponentProps` does not accept as `undefined`.
 */
type DefinedPluginProp<TComponentProps> = {
  [TKey in keyof TanStackDevtoolsPluginProps]-?: undefined extends PropType<
    TComponentProps,
    TKey
  >
    ? never
    : TKey
}[keyof TanStackDevtoolsPluginProps]

/**
 * Rejects an `undefined` plugin prop in the props passed to a plugin, `TPassedProps`, unless the
 * component accepts it. An optional prop also accepts an explicit `undefined`, which would override
 * the value the devtools pass. The second mapped type only lets TypeScript infer `TPassedProps`.
 */
type CheckedPluginProps<TComponentProps, TPassedProps> = {
  [TKey in keyof TPassedProps & DefinedPluginProp<TComponentProps>]: PropType<
    TComponentProps,
    TKey
  >
} & { [TKey in keyof TPassedProps]: unknown }

/**
 * The arguments of `Plugin` and `NoOpPlugin`: the custom props of the component, which can be left
 * out when none of them is required.
 */
type PluginArgs<TComponentProps, TPassedProps> =
  {} extends CustomProps<TComponentProps>
    ? [
        props?: CustomProps<TComponentProps> &
          CheckedPluginProps<TComponentProps, TPassedProps>,
      ]
    : [
        props: CustomProps<TComponentProps> &
          CheckedPluginProps<TComponentProps, TPassedProps>,
      ]

/**
 * Creates a devtools plugin from a Solid component, and a no-op version of it for production.
 * @param options - The component to render in the pane, and the details of the plugin.
 * @returns Two functions that take extra props for the component and return a plugin: one that
 * renders `Component`, and one with the same name and ID that renders nothing.
 * @see {@link createSolidPanel} to create the `Component` from a devtools core.
 * @example
 * ```tsx
 * import { createSolidPlugin } from '@tanstack/devtools-utils/solid'
 *
 * const [MyPlugin, NoOpPlugin] = createSolidPlugin({
 *   name: 'My Store',
 *   Component: (props) => <MyStorePanel theme={props.theme} />,
 * })
 *
 * const ActivePlugin =
 *   process.env.NODE_ENV === 'development' ? MyPlugin : NoOpPlugin
 * ```
 */
export function createSolidPlugin<
  TComponentProps extends object | undefined = DevtoolsPanelProps,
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
  Component: (props: TComponentProps) => JSX.Element
}) {
  /**
   * Builds the plugin to pass to the `plugins` of the devtools.
   * @param args - Extra props for the component. They override the plugin props of the same name.
   * @returns The plugin, which renders `Component` with the current plugin props and the extra props.
   */
  function Plugin<TPassedProps>(
    ...args: PluginArgs<NonNullable<TComponentProps>, TPassedProps>
  ) {
    const [customProps] = args
    return {
      ...config,
      render: (_el: HTMLElement, props: TanStackDevtoolsPluginProps) => {
        // `merge` reads each prop when it is used, so the plugin props stay reactive.
        const componentProps: object = merge(props, customProps)
        return <Component {...(componentProps as TComponentProps & object)} />
      },
    }
  }
  /**
   * Builds the plugin that takes the place of `Plugin` in production.
   * @param _args - Unused.
   * @returns The plugin with the same details, which renders an empty fragment.
   */
  function NoOpPlugin<TPassedProps>(
    ..._args: PluginArgs<NonNullable<TComponentProps>, TPassedProps>
  ) {
    return {
      ...config,
      render: (_el: HTMLElement, _props: TanStackDevtoolsPluginProps) => <></>,
    }
  }
  return [Plugin, NoOpPlugin] as const
}
