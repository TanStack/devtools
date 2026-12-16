<script setup lang="ts">
import { PLUGIN_CONTAINER_ID, TanStackDevtoolsCore } from '@tanstack/devtools'
import { onMounted, onScopeDispose, ref, shallowRef, watchEffect } from 'vue'
import type { TanStackDevtoolsPlugin } from '@tanstack/devtools'
import type { Component, DefineComponent } from 'vue'
import type {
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

/**
 * Titles are tracked by their heading element, not its id. The strip creates
 * a new heading with the same id when a plugin returns to it, and a Teleport
 * whose `to` is unchanged stays in the old, detached heading. A new heading
 * gets a new key, so its Teleport mounts into it.
 */
type TitleEntry = {
  key: number
  element: HTMLElement
  component: Component
  props: Record<string, unknown>
}
let nextTitleKey = 0
const titlesToRender = shallowRef<Array<TitleEntry>>([])
const pluginsToRender = shallowRef<Array<PaneEntry>>([])
let nextPaneKey = 0
const div = ref<HTMLElement>()

/**
 * Drop any existing entry for a mount element before adding the new one.
 *
 * `render` is called again whenever the theme or the panel's open state
 * changes, and the core reuses the same mount node for the lifetime of a
 * plugin. Appending unconditionally therefore stacked a second copy of the
 * plugin into the same container every time.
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
            const existing = titlesToRender.value.find(
              (title) => title.element === e,
            )
            const entry: TitleEntry = {
              key: existing?.key ?? nextTitleKey++,
              element: e,
              component: plugin.name as DefineComponent<any>,
              props: { ...props },
            }
            titlesToRender.value = existing
              ? titlesToRender.value.map((title) =>
                  title === existing ? entry : title,
                )
              : [...titlesToRender.value, entry]
          },
    destroyTitle: (heading) => {
      titlesToRender.value = titlesToRender.value.filter(
        (title) => title.element !== heading,
      )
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
    :key="title.key"
    :to="title.element"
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
