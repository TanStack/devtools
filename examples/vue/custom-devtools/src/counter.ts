import { readonly, ref } from 'vue'
import { DevtoolsEventClient } from './eventClient.ts'

export function createCounter() {
  const count = ref(0)
  const history: Array<number> = []

  const update = (next: number) => {
    count.value = next
    history.push(next)

    // The emit eventSuffix must match that of the EventMap defined in eventClient.ts
    DevtoolsEventClient.emit('counter-state', { count: next, history })
  }

  return {
    count: readonly(count),
    increment: () => update(count.value + 1),
    decrement: () => update(count.value - 1),
  }
}
