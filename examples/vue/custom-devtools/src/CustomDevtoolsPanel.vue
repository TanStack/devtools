<script setup lang="ts">
import { onMounted, onUnmounted, shallowRef } from 'vue'
import { DevtoolsEventClient } from './eventClient.ts'

// Each event replaces the whole value, so it does not need a deep ref
const counter = shallowRef<{ count: number; history: Array<number> }>()

let cleanup: (() => void) | undefined

onMounted(() => {
  // subscribe to the emitted event
  cleanup = DevtoolsEventClient.on('counter-state', (e) => {
    counter.value = e.payload
  })
})

onUnmounted(() => cleanup?.())
</script>

<template>
  <div>
    <div>counter state: {{ counter?.count }}</div>
    <div>counter history: {{ JSON.stringify(counter?.history) }}</div>
  </div>
</template>
