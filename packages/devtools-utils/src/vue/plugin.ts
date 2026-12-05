import { Fragment } from 'vue'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type {
  AllowedComponentProps,
  Component,
  ComponentCustomProps,
  EmitsOptions,
  EmitsToProps,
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
    TComponent extends unknown ? [ComponentMemberProps<TComponent>] : never
  > extends [infer TProps]
    ? TProps
    : never

type UnionToIntersection<TUnion> = (
  TUnion extends unknown ? (value: TUnion) => void : never
) extends (value: infer TIntersection) => void
  ? TIntersection
  : never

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
          ? EmitsToProps<TEmits>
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
 * Makes the props that `@tanstack/vue-devtools` already passes optional, since
 * they only need to be passed to override them, and the ones it passes with a
 * value they do not accept required, since they must be overridden.
 */
type WithoutInjected<TProps> = TProps extends unknown
  ? WithoutInjectedProps<TProps>
  : never

type WithoutInjectedProps<TProps> = Omit<
  TProps,
  Extract<keyof TProps, keyof TanStackDevtoolsPluginProps>
> &
  Partial<Pick<TProps, InjectedKey<TProps>>> &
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

export function createVuePlugin<TComponent extends Component>(
  name: string,
  component: TComponent,
) {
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
      component: Fragment,
      props,
    }
  }
  return [Plugin, NoOpPlugin] as const
}
