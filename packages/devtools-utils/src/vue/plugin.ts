import { Fragment } from 'vue'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type {
  AllowedComponentProps,
  Component,
  ComponentCustomProps,
  VNodeProps,
} from 'vue'

/**
 * The props a parent can pass to `TComponent`, without the ones Vue accepts on
 * every component (`key`, `ref`, `class`, `style`, ...).
 */
type VueComponentProps<TComponent> = TComponent extends new (...args: any) => {
  $props: infer TProps
}
  ? {
      -readonly [
        TKey in keyof TProps as TKey extends keyof (VNodeProps &
          AllowedComponentProps &
          ComponentCustomProps)
          ? never
          : TKey
      ]: TProps[TKey]
    }
  : TComponent extends (props: infer TProps, ...args: any) => any
    ? TProps
    : {}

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
type WithoutInjected<TProps> = Omit<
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
type VuePluginProps<
  TComponent,
  TProps = VueComponentProps<TComponent>,
> = Simplify<
  WithoutInjected<Omit<TProps, 'devtoolsProps'>> &
    (TProps extends { devtoolsProps?: infer TDevtoolsProps }
      ? unknown extends TDevtoolsProps
        ? {}
        : WithoutInjected<NonNullable<TDevtoolsProps>>
      : {})
>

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
