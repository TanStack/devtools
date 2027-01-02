import NoOp from './NoOp.svelte'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { Component } from 'svelte'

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
 * up from the plugin props, so that the ones only covered by an index signature are checked too. A
 * prop of type `never` is left out, since no value can override it: a component without props can
 * have the type `Record<string, never>`.
 */
type RejectedPluginProp<TComponentProps> = {
  [
    TKey in keyof TanStackDevtoolsPluginProps
  ]-?: TKey extends keyof TComponentProps
    ? [TComponentProps[TKey]] extends [never]
      ? never
      : TanStackDevtoolsPluginProps[TKey] extends TComponentProps[TKey]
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
 * The plugin props that `TComponentProps` does not accept as `undefined`.
 */
type DefinedPluginProp<TComponentProps> = {
  [
    TKey in keyof TanStackDevtoolsPluginProps
  ]-?: TKey extends keyof TComponentProps
    ? undefined extends TComponentProps[TKey]
      ? never
      : TKey
    : never
}[keyof TanStackDevtoolsPluginProps] &
  keyof TComponentProps

/**
 * The plugin props that `TPassedProps` can set to `undefined` although `TComponentProps` does not
 * accept it. Only the members of `TPassedProps` that are meant for `TComponentProps` are checked. A
 * prop that is optional and never has a value is ignored, since TypeScript adds such props when it
 * unites object literals, as in `condition ? { theme: 'dark' } : {}`. So is a prop of type `any`,
 * such as the ones of a `Record<string, any>`.
 */
type UndefinedPluginProp<TComponentProps, TPassedProps> =
  TPassedProps extends CustomProps<TComponentProps>
    ? {
        [
          TKey in keyof TPassedProps & DefinedPluginProp<TComponentProps>
        ]-?: unknown extends TPassedProps[TKey]
          ? never
          : undefined extends TPassedProps[TKey]
            ? Pick<TPassedProps, TKey> extends {
                [TPassedKey in TKey]?: undefined
              }
              ? {} extends Pick<TPassedProps, TKey>
                ? never
                : TKey
              : TKey
            : never
      }[keyof TPassedProps & DefinedPluginProp<TComponentProps>]
    : never

/**
 * `CustomProps`, without an `undefined` plugin prop in the props passed to a plugin, `TPassedProps`,
 * unless the component accepts it. An optional prop also accepts an explicit `undefined`, which
 * would override the value the devtools pass. Each member of a union is checked on its own.
 */
type CheckedProps<TComponentProps, TPassedProps> =
  TComponentProps extends unknown
    ? CustomProps<TComponentProps> & {
        [
          TKey in UndefinedPluginProp<TComponentProps, TPassedProps>
        ]: TComponentProps[TKey]
      }
    : never

/**
 * `CheckedProps`. The condition lets TypeScript infer `TPassedProps` from the whole argument, which
 * keeps the members of a union, and is only true when there is no argument to infer it from.
 */
type PassedProps<TComponentProps, TPassedProps> = unknown extends TPassedProps
  ? CustomProps<TComponentProps> & TPassedProps
  : CheckedProps<TComponentProps, TPassedProps>

/**
 * The arguments of a plugin: the custom props of the component, which can be left out when none of
 * them is required.
 */
type PluginArgs<TComponentProps, TPassedProps> =
  {} extends CustomProps<TComponentProps>
    ? [props?: PassedProps<TComponentProps, TPassedProps>]
    : [props: PassedProps<TComponentProps, TPassedProps>]

type SveltePlugin<TComponentProps extends Record<string, any>> = <TPassedProps>(
  ...args: PluginArgs<TComponentProps, TPassedProps>
) => {
  name: string
  id?: string
  defaultOpen?: boolean
  component: Component<TComponentProps>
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
      component: Component,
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
