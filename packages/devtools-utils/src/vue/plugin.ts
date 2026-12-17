import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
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
 * The props of `TProps` that `@tanstack/vue-devtools` already passes from the
 * devtools core (`theme`, `devtoolsOpen`) with a value they accept.
 */
type InjectedKey<TProps> = {
  [
    TKey in Extract<keyof TProps, keyof TanStackDevtoolsPluginProps>
  ]-?: TanStackDevtoolsPluginProps[TKey] extends TProps[TKey] ? TKey : never
}[Extract<keyof TProps, keyof TanStackDevtoolsPluginProps>]

/**
 * Removes the props that `@tanstack/vue-devtools` already passes, since they
 * belong to the devtools, and requires the ones it passes with a value they do
 * not accept, since they must be overridden.
 */
type WithoutInjected<TProps> = TProps extends unknown
  ? WithoutInjectedProps<TProps>
  : never

type WithoutInjectedProps<TProps> = Omit<
  TProps,
  Extract<keyof TProps, keyof TanStackDevtoolsPluginProps>
> &
  Required<
    Pick<
      TProps,
      Exclude<
        Extract<keyof TProps, keyof TanStackDevtoolsPluginProps>,
        InjectedKey<TProps>
      >
    >
  >

type Simplify<T> = { [TKey in keyof T]: T[TKey] }

/**
 * `@tanstack/vue-devtools` renders the component with
 * `{ ...TanStackDevtoolsPluginProps, ...props }` and passes the same object as
 * `devtoolsProps`, so the props it expects there are required instead.
 */
type VuePluginProps<TComponent> = PluginProps<VueComponentProps<TComponent>>

type PluginProps<TProps> = TProps extends unknown
  ? Simplify<
      WithoutInjected<Omit<TProps, 'devtoolsProps'>> &
        (TProps extends { devtoolsProps?: infer TDevtoolsProps }
          ? unknown extends TDevtoolsProps
            ? {}
            : WithoutInjected<NonNullable<TDevtoolsProps>>
          : {})
    >
  : never

/**
 * The real plugin and the no-op plugin share this type, so
 * `isDev ? Plugin : NoOpPlugin` keeps a single type. `component` is a plain
 * `Component`, as `@tanstack/vue-devtools` takes it: Vue requires the props
 * options of a `Component<Props>` to list every prop, so a union of components
 * with different props is not a `Component` of the props they all accept.
 */
type VuePlugin<TProps> = (props: TProps) => {
  name: string
  component: Component
  props: TProps
}

type PluginFactories<TProps> = readonly [VuePlugin<TProps>, VuePlugin<TProps>]

// `Fragment` is not a Vue `Component`. A functional component that returns
// `null` accepts any props and renders only a comment.
function NoOp() {
  return null
}

export function createVuePlugin<TComponent extends Component>(
  name: string,
  component: TComponent,
): PluginFactories<VuePluginProps<TComponent>>
// Keep calls that explicitly specify the component props working.
export function createVuePlugin<TProps extends Record<string, any>>(
  name: string,
  component: DefineComponent<TProps, {}, unknown>,
): PluginFactories<TProps>
export function createVuePlugin<TComponent extends Component>(
  name: string,
  component: TComponent,
): PluginFactories<VuePluginProps<TComponent>> {
  function Plugin(props: VuePluginProps<TComponent>) {
    return {
      name,
      component,
      props,
    }
  }
  function NoOpPlugin(props: VuePluginProps<TComponent>) {
    return {
      name,
      component: NoOp,
      props,
    }
  }
  return [Plugin, NoOpPlugin] as const
}
