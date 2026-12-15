import type { Type } from '@angular/core'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

export interface DevtoolsPluginProps extends TanStackDevtoolsPluginProps {
  [key: string]: any
}

export type TanStackDevtoolsAngularPluginRenderFn<
  TInputs extends DevtoolsPluginProps,
> =
  | ((inputs: () => TInputs, hostElement: HTMLElement) => () => void)
  | Type<unknown>
  | null

export type TanStackDevtoolsAngularPluginRender<
  T extends DevtoolsPluginProps,
> =
  | null
  | Type<any>
  | (() =>
      | TanStackDevtoolsAngularPluginRenderFn<T>
      | Promise<TanStackDevtoolsAngularPluginRenderFn<T>>)

type AngularPlugin<T extends DevtoolsPluginProps> = (
  inputs?: T | (() => T),
) => {
  name: string
  id?: string
  defaultOpen?: boolean
  render: TanStackDevtoolsAngularPluginRender<T>
  inputs?: T | (() => T)
}

export function createAngularPlugin<T extends DevtoolsPluginProps>({
  render,
  ...config
}: {
  name: string
  id?: string
  defaultOpen?: boolean
  render: NonNullable<TanStackDevtoolsAngularPluginRender<T>>
}): readonly [AngularPlugin<T>, AngularPlugin<T>] {
  function Plugin(inputs?: T | (() => T)) {
    return {
      ...config,
      render,
      inputs,
    }
  }

  function NoOpPlugin(_inputs?: T | (() => T)) {
    return {
      ...config,
      render: null,
    }
  }

  return [Plugin, NoOpPlugin] as const
}
