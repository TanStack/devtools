import { createSignal } from 'solid-js'
import { DevtoolsEventClient } from './eventClient.ts'

export function createCounter() {
  const [count, setCount] = createSignal(0)
  const history: Array<number> = []

  const update = (delta: number) => {
    // Solid applies writes in a batch, so use the value the setter returns
    // instead of reading `count()` right after it
    const next = setCount((prev) => prev + delta)
    history.push(next)

    // The emit eventSuffix must match that of the EventMap defined in eventClient.ts
    DevtoolsEventClient.emit('counter-state', { count: next, history })
  }

  return {
    count,
    increment: () => update(1),
    decrement: () => update(-1),
  }
}
