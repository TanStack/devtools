<script setup lang="ts">
import { TanStackDevtools } from '@tanstack/vue-devtools'
import CustomDevtoolsPanel from './CustomDevtoolsPanel.vue'
import { createCounter } from './counter.ts'
import type { TanStackDevtoolsVuePlugin } from '@tanstack/vue-devtools'

const { count, increment, decrement } = createCounter()

const plugins: Array<TanStackDevtoolsVuePlugin> = [
  {
    name: 'Custom devtools',
    component: CustomDevtoolsPanel,
  },
]
</script>

<template>
  <h1>Custom plugins</h1>
  <h2>Count: {{ count }}</h2>
  <div class="actions">
    <button type="button" @click="increment">+ increase</button>
    <button type="button" @click="decrement">− decrease</button>
  </div>

  <TanStackDevtools :event-bus-config="{ debug: true }" :plugins="plugins" />
</template>

<style scoped>
.actions {
  display: flex;
  gap: 4px;
}
</style>
