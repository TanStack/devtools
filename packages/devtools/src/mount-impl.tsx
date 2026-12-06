import { Portal, render } from '@solidjs/web'
import { ClientEventBus } from '@tanstack/devtools-event-bus/client'
import { Show, createComponent, createSignal } from 'solid-js'
import { DevtoolsProvider } from './context/devtools-context'
import { PiPProvider } from './context/pip-context'
import type { ClientEventBusConfig } from '@tanstack/devtools-event-bus/client'
import type { Component } from 'solid-js'
import type {
  TanStackDevtoolsConfig,
  TanStackDevtoolsPlugin,
} from './context/devtools-context'
import type { LiveConfig } from './context/devtools-store'

interface MountOptions {
  el: HTMLElement
  plugins: Array<TanStackDevtoolsPlugin>
  config: TanStackDevtoolsConfig
  eventBusConfig?: ClientEventBusConfig
  onSetPlugins: (
    setPlugins: (plugins: Array<TanStackDevtoolsPlugin>) => void,
  ) => void
  onSetLiveConfig: (setLiveConfig: (config: LiveConfig) => void) => void
}

interface MountResult {
  dispose: () => void
  eventBus: { stop: () => void }
}

export function mountDevtools(options: MountOptions): MountResult {
  const { el, plugins, config, eventBusConfig, onSetPlugins, onSetLiveConfig } =
    options

  const eventBus = new ClientEventBus(eventBusConfig)
  eventBus.start()

  // Loaded by hand rather than with `lazy`, which would need a `Loading`
  // boundary to keep the root from waiting on the chunk.
  const [devtools, setDevtools] = createSignal<Component>()
  void import('./devtools').then((mod) => setDevtools(() => mod.default))

  const dispose = render(
    () => (
      <DevtoolsProvider
        plugins={plugins}
        config={config}
        onSetPlugins={onSetPlugins}
        onSetLiveConfig={onSetLiveConfig}
      >
        <PiPProvider>
          <Portal mount={el}>
            {/* Set once, when the chunk arrives. */}
            <Show when={devtools()} keyed>
              {(Shell) => createComponent(Shell, {})}
            </Show>
          </Portal>
        </PiPProvider>
      </DevtoolsProvider>
    ),
    el,
  )

  return { dispose, eventBus }
}
