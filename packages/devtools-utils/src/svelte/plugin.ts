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
 * The plugin props in `TComponentProps` that do not accept the value the devtools pass. They are
 * collected as keys first, since `-?` on the props would also remove `undefined` from their values.
 */
type RejectedPluginProp<TComponentProps> = Extract<
  keyof {
    [
      TKey in keyof TComponentProps as Exclude<
        Extract<TKey, keyof TanStackDevtoolsPluginProps>,
        AcceptedPluginProp<TComponentProps, TKey>
      >
    ]: TKey
  },
  keyof TComponentProps
>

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
 * The props can be left out when none of them is required.
 */
type PluginArgs<TProps> = {} extends TProps ? [props?: TProps] : [props: TProps]

type SveltePlugin<TComponentProps extends Record<string, any>> = (
  ...args: PluginArgs<CustomProps<TComponentProps>>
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
