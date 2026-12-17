<script setup lang="ts">
import { PLUGIN_CONTAINER_ID, TanStackDevtoolsCore } from '@tanstack/devtools'
import { onMounted, onScopeDispose, ref, shallowRef, watchEffect } from 'vue'
import type { TanStackDevtoolsPlugin } from '@tanstack/devtools'
import type { Component, DefineComponent } from 'vue'
import type {
  RenderArray,
  TanStackDevtoolsVueInit,
  TanStackDevtoolsVuePlugin,
} from './types'

/**
 * A plugin pane, tracked by the element the core mounts it into.
 *
 * Panes are teleported to `element` rather than to a `#id` selector: Vue
 * resolves a selector with the main `document`, which never finds a pane inside
 * the detached window, and a selector that stays the same is never resolved
 * again when the core replaces the pane element with a new one carrying the same
 * id. `key` changes whenever `element` does, so Vue moves the pane into the new
 * element.
 */
type PaneEntry = {
  key: number
  id: string
  element: HTMLElement
  component: Component
  props: Record<string, unknown>
}

const props = defineProps<TanStackDevtoolsVueInit>()

const titlesToRender = shallowRef<RenderArray>([])
const pluginsToRender = shallowRef<Array<PaneEntry>>([])
let nextPaneKey = 0
const div = ref<HTMLElement>()

/**
 * Drop any existing entry for a mount element before adding the new one.
 *
 * `render` and the title callback are called again whenever the theme or the
 * panel's open state changes, and the core reuses the same mount node for the
 * lifetime of a plugin. Appending unconditionally therefore stacked a second copy
 * of the plugin into the same container every time.
 */
function replaceById<T extends { id: string }>(
  entries: Array<T>,
  id: string,
): Array<T> {
  return entries.filter((entry) => entry.id !== id)
}

function getPlugin(plugin: TanStackDevtoolsVuePlugin): TanStackDevtoolsPlugin {
  return {
    id: plugin.id,
    name:
      typeof plugin.name === 'string'
        ? plugin.name
        : (e, props) => {
            const id = e.getAttribute('id')!
            titlesToRender.value = [
              ...replaceById(titlesToRender.value, id),
              {
                id,
                component: plugin.name as DefineComponent<any>,
                props: { ...props },
              },
            ]
          },
    render: (e, props) => {
      const id = e.getAttribute('id')!
      const previous = pluginsToRender.value.find((pane) => pane.id === id)
      pluginsToRender.value = [
        ...replaceById(pluginsToRender.value, id),
        {
          key: previous?.element === e ? previous.key : nextPaneKey++,
          id,
          element: e,
          component: plugin.component,
          props: { ...props, ...plugin.props },
        },
      ]
    },
    destroy: (pluginId) => {
      pluginsToRender.value = pluginsToRender.value.filter(
        (plugin) => plugin.id !== `${PLUGIN_CONTAINER_ID}-${pluginId}`,
      )
    },
  }
}

const devtools = new TanStackDevtoolsCore({
  config: props.config,
  eventBusConfig: props.eventBusConfig,
  plugins: props.plugins?.map(getPlugin),
})

watchEffect(() => {
  devtools.setConfig({
    // Always pass the function-valued keys, so removing one from `config`
    // clears it in the core instead of keeping the previous value.
    config: {
      ...props.config,
      customTrigger: props.config?.customTrigger,
      openSourceUrl: props.config?.openSourceUrl,
    },
    eventBusConfig: props.eventBusConfig,
    plugins: props.plugins?.map(getPlugin),
  })
})

onMounted(() => {
  if (div.value) {
    devtools.mount(div.value)
  }
})

onScopeDispose(() => {
  devtools.unmount()
})
</script>

<template>
  <div ref="div" />
  <Teleport
    v-for="title in titlesToRender"
    :key="title.id"
    :to="'#' + title.id"
  >
    <component :is="title.component" v-bind="title.props" />
  </Teleport>
  <Teleport v-for="pane in pluginsToRender" :key="pane.key" :to="pane.element">
    <component
      :is="pane.component"
      :devtools-props="pane.props"
      v-bind="pane.props"
    />
  </Teleport>
</template>
