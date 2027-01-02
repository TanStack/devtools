import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { ReactNode } from 'react'
import type { PluginArgs } from '../plugin-props'
import type { DevtoolsPanelProps } from './panel'

/**
 * `T` without `{}`, which `ReactNode` includes in the types of React 17 and older, and which accepts
 * any object.
 */
type WithoutEmptyObject<T> = T extends unknown
  ? {} extends T
    ? never
    : T
  : never

/**
 * What a component can return, except a promise: React does not support async components on the
 * client.
 */
type RenderedNode = Exclude<WithoutEmptyObject<ReactNode>, Promise<unknown>>

/**
 * `T` with a `key` that only accepts `undefined`, since React does not pass it to the component.
 */
type WithoutKey<T> = {
  [TKey in keyof T]: TKey extends 'key' ? Extract<T[TKey], undefined> : T[TKey]
}

/**
 * Creates a devtools plugin from a React component, and a no-op version of it for production.
 * @param options - The component to render in the pane, and the details of the plugin.
 * @returns Two functions that take extra props for the component and return a plugin: one that
 * renders `Component`, and one with the same name and ID that renders nothing.
 * @see {@link createReactPanel} to create the `Component` from a devtools core.
 * @example
 * ```tsx
 * import { createReactPlugin } from '@tanstack/devtools-utils/react'
 *
 * const [MyPlugin, NoOpPlugin] = createReactPlugin({
 *   name: 'My Store',
 *   Component: ({ theme }) => <MyStorePanel theme={theme} />,
 * })
 *
 * const ActivePlugin =
 *   process.env.NODE_ENV === 'development' ? MyPlugin : NoOpPlugin
 * ```
 */
export function createReactPlugin<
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
  Component: (props: TComponentProps) => RenderedNode
}) {
  /**
   * Builds the plugin to pass to the `plugins` of the devtools.
   * @param args - Extra props for the component. They override the plugin props of the same name.
   * @returns The plugin, which renders `Component` with the current plugin props and the extra props.
   */
  function Plugin<TPassedProps>(
    ...args: PluginArgs<WithoutKey<NonNullable<TComponentProps>>, TPassedProps>
  ) {
    const [customProps] = args
    return {
      ...config,
      render: (_el: HTMLElement, props: TanStackDevtoolsPluginProps) => {
        const componentProps = { ...props, ...customProps } as TComponentProps &
          object
        return <Component {...componentProps} />
      },
    }
  }
  /**
   * Builds the plugin that takes the place of `Plugin` in production.
   * @param _args - Unused.
   * @returns The plugin with the same details, which renders an empty fragment.
   */
  function NoOpPlugin<TPassedProps>(
    ..._args: PluginArgs<WithoutKey<NonNullable<TComponentProps>>, TPassedProps>
  ) {
    return {
      ...config,
      render: (_el: HTMLElement, _props: TanStackDevtoolsPluginProps) => <></>,
    }
  }
  return [Plugin, NoOpPlugin] as const
}
