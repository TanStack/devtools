import NoOp from './NoOp.svelte'
import type { Component } from 'svelte'

type SveltePlugin<TComponentProps extends Record<string, any>> = (
  props?: TComponentProps,
) => {
  name: string
  id?: string
  defaultOpen?: boolean
  component: Component<TComponentProps>
  props: TComponentProps | undefined
}

export function createSveltePlugin<
  TComponentProps extends Record<string, any>,
>({
  Component,
  ...config
}: {
  name: string
  id?: string
  defaultOpen?: boolean
  Component: Component<TComponentProps>
}): readonly [SveltePlugin<TComponentProps>, SveltePlugin<TComponentProps>] {
  function Plugin(props?: TComponentProps) {
    return {
      ...config,
      component: Component,
      props,
    }
  }

  function NoOpPlugin(props?: TComponentProps) {
    return {
      ...config,
      component: NoOp,
      props,
    }
  }

  return [Plugin, NoOpPlugin] as const
}
