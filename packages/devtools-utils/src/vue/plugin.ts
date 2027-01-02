import type {
  AllowedComponentProps,
  Component,
  ComponentCustomProps,
  DefineComponent,
  EmitsOptions,
  ExtractDefaultPropTypes,
  ExtractPropTypes,
  VNodeProps,
} from 'vue'
import type { CustomProps, PluginArgs, Simplify } from '../plugin-props'

/**
 * The props a parent can pass to `TComponent`, without the ones Vue accepts on
 * every component (`key`, `ref`, `class`, `style`, ...). For a union of
 * component types, such as `Component<Props>`, they must suit every member.
 */
type VueComponentProps<TComponent> =
  UnionToIntersection<
    TComponent extends unknown
      ? { props: ComponentMemberProps<TComponent> }
      : never
  > extends { props: infer TProps }
    ? TProps
    : never

type UnionToIntersection<TUnion> = (
  TUnion extends unknown ? (value: TUnion) => void : never
) extends (value: infer TIntersection) => void
  ? TIntersection
  : never

// Vue 3.2 keeps EmitsToProps private.
type ListenerProps<T extends EmitsOptions> =
  T extends Array<infer E extends string>
    ? { [K in E as `on${Capitalize<K>}`]?: (...args: Array<any>) => any }
    : {
        [K in keyof T & string as `on${Capitalize<K>}`]?: T[K] extends (
          ...args: infer A
        ) => any
          ? (...args: A) => any
          : (...args: Array<any>) => any
      }

type ComponentMemberProps<TComponent> = TComponent extends new (
  ...args: any
) => {
  $props: infer TProps
}
  ? WithoutVNodeProps<TProps>
  : TComponent extends (props: infer TProps, ...args: any) => any
    ? TProps
    : (TComponent extends { props: infer TPropsOptions }
        ? TPropsOptions extends ReadonlyArray<infer TKey extends string>
          ? { [TPropKey in TKey]?: any }
          : Omit<
              ExtractPropTypes<TPropsOptions>,
              keyof ExtractDefaultPropTypes<TPropsOptions>
            > &
              Partial<ExtractDefaultPropTypes<TPropsOptions>>
        : {}) &
        (TComponent extends { emits: infer TEmits extends EmitsOptions }
          ? ListenerProps<TEmits>
          : {})

type WithoutVNodeProps<TProps> = TProps extends unknown
  ? {
      -readonly [
        TKey in keyof TProps as TKey extends keyof (VNodeProps &
          AllowedComponentProps &
          ComponentCustomProps)
          ? never
          : TKey
      ]: TProps[TKey]
    }
  : never

/**
 * `@tanstack/vue-devtools` renders the component with
 * `{ ...TanStackDevtoolsPluginProps, ...props }` and passes the same object as
 * `devtoolsProps`, so the props it expects there are taken instead.
 */
type VuePluginProps<TComponent> = FlattenedProps<VueComponentProps<TComponent>>

type FlattenedProps<TProps> = TProps extends unknown
  ? Simplify<
      {
        [TKey in keyof TProps as Exclude<TKey, 'devtoolsProps'>]: TProps[TKey]
      } & (TProps extends { devtoolsProps?: infer TDevtoolsProps }
        ? unknown extends TDevtoolsProps
          ? {}
          : NonNullable<TDevtoolsProps>
        : {})
    >
  : never

/**
 * The details of a plugin created from an options object.
 */
type PluginConfig = {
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
}

type PluginOptions<TComponent> = PluginConfig & {
  /**
   * The component rendered in the pane. It receives the plugin props, such as `theme`, merged with
   * the extra props.
   */
  Component: TComponent
}

/**
 * The real plugin and the no-op plugin share this type, so
 * `isDev ? Plugin : NoOpPlugin` keeps a single type. `component` is a plain
 * `Component`, as `@tanstack/vue-devtools` takes it: Vue requires the props
 * options of a `Component<Props>` to list every prop, so a union of components
 * with different props is not a `Component` of the props they all accept.
 */
type VuePlugin<TProps, TConfig> = <TPassedProps>(
  ...args: PluginArgs<TProps, TPassedProps>
) => Simplify<
  TConfig & {
    component: Component
    props: CustomProps<TProps>
  }
>

type PluginFactories<TProps, TConfig = { name: string }> = readonly [
  VuePlugin<TProps, TConfig>,
  VuePlugin<TProps, TConfig>,
]

/**
 * Renders only a comment, and accepts any props. `Fragment` cannot be used for this, since it is
 * not a Vue `Component`.
 * @returns Always `null`.
 */
function NoOp() {
  return null
}

/**
 * Creates a devtools plugin from a Vue component, and a no-op version of it for production. The
 * props that the returned functions take are inferred from the component. The ones the devtools
 * already pass, such as `theme`, are optional, and override the passed value when given.
 * @param options - The component to render in the pane, and the details of the plugin.
 * @returns Two functions that take the props of the component and return a plugin: one that renders
 * `Component`, and one with the same name and ID that renders nothing.
 * @see {@link createVuePanel} to create the `Component` from a devtools core.
 * @example
 * ```ts
 * import { createVuePlugin } from '@tanstack/devtools-utils/vue'
 * import MyStorePanel from './MyStorePanel.vue'
 *
 * const [MyPlugin, NoOpPlugin] = createVuePlugin({
 *   name: 'My Store',
 *   id: 'my-store',
 *   Component: MyStorePanel,
 * })
 *
 * const plugins = [MyPlugin()]
 * ```
 */
export function createVuePlugin<TComponent extends Component>(
  options: PluginOptions<TComponent>,
): PluginFactories<VuePluginProps<TComponent>, PluginConfig>
/**
 * Creates a devtools plugin with explicit component props, for calls that specify the type of the
 * props, as in `createVuePlugin<Props>({ ... })`. The ones the devtools already pass, such as
 * `theme`, are optional here too. The component has to be typed as
 * `DefineComponent<Props, {}, unknown>`. For any other component, leave out the type argument, so
 * that the props are inferred.
 * @param options - The component to render in the pane, and the details of the plugin.
 * @returns Two functions that take the props of the component and return a plugin: one that renders
 * `Component`, and one with the same name and ID that renders nothing.
 * @see {@link createVuePanel} to create the `Component` from a devtools core.
 */
export function createVuePlugin<TProps extends Record<string, any>>(
  options: PluginOptions<DefineComponent<TProps, {}, unknown>>,
): PluginFactories<TProps, PluginConfig>
/**
 * Creates a devtools plugin from a Vue component, and a no-op version of it for production. The
 * props that the returned functions take are inferred from the component. The ones the devtools
 * already pass, such as `theme`, are optional, and override the passed value when given. To set the
 * `id` or `defaultOpen` of the plugin, pass an options object instead.
 * @param name - The name shown as the title of the plugin.
 * @param component - The component rendered in the pane.
 * @returns Two functions that take the props of the component and return a plugin: one that renders
 * `component`, and one with the same name that renders nothing.
 * @see {@link createVuePanel} to create the `component` from a devtools core.
 * @example
 * ```ts
 * import { createVuePlugin } from '@tanstack/devtools-utils/vue'
 * import MyStorePanel from './MyStorePanel.vue'
 *
 * const [MyPlugin, NoOpPlugin] = createVuePlugin('My Store', MyStorePanel)
 *
 * const plugins = [MyPlugin()]
 * ```
 */
export function createVuePlugin<TComponent extends Component>(
  name: string,
  component: TComponent,
): PluginFactories<VuePluginProps<TComponent>>
/**
 * Creates a devtools plugin with explicit component props, for calls that specify the type of the
 * props, as in `createVuePlugin<Props>(...)`. The ones the devtools already pass, such as `theme`, are
 * optional here too. The component has to be typed as `DefineComponent<Props, {}, unknown>`. For any
 * other component, leave out the type argument, so that the props are inferred.
 * @param name - The name shown as the title of the plugin.
 * @param component - The component rendered in the pane.
 * @returns Two functions that take the props of the component and return a plugin: one that renders
 * `component`, and one with the same name that renders nothing.
 * @see {@link createVuePanel} to create the `component` from a devtools core.
 */
export function createVuePlugin<TProps extends Record<string, any>>(
  name: string,
  component: DefineComponent<TProps, {}, unknown>,
): PluginFactories<TProps>
/**
 * Implements every overload. They only differ in how the plugin is passed, and in the type of the
 * props.
 * @param args - The options, or the name and the component.
 * @returns Two functions that take the props of the component and return a plugin: one that renders
 * the component, and one with the same details that renders nothing.
 */
export function createVuePlugin<TComponent extends Component>(
  ...args:
    | [options: PluginOptions<TComponent>]
    | [name: string, component: TComponent]
): PluginFactories<VuePluginProps<TComponent>, PluginConfig> {
  type Props = CustomProps<VuePluginProps<TComponent>>

  const { Component: component, ...config } =
    args.length === 1 ? args[0] : { name: args[0], Component: args[1] }

  /**
   * Builds the plugin to pass to the `plugins` of the devtools.
   * @param props - The props for the component. They override the plugin props of the same name.
   * Empty if omitted.
   * @returns The plugin, which renders the component.
   */
  function Plugin(props = {} as Props) {
    return {
      ...config,
      component,
      props,
    }
  }
  /**
   * Builds the plugin that takes the place of `Plugin` in production.
   * @param props - Kept on the plugin, so that both have the same type. Empty if omitted.
   * @returns The plugin with the same details, which renders nothing.
   */
  function NoOpPlugin(props = {} as Props) {
    return {
      ...config,
      component: NoOp,
      props,
    }
  }
  return [Plugin, NoOpPlugin] as const
}
