import { DevtoolsEventClient } from './eventClient.ts'

export function createCounter() {
  let count = $state(0)
  const history: Array<number> = []

  const update = (next: number) => {
    count = next
    history.push(next)

    // The emit eventSuffix must match that of the EventMap defined in eventClient.ts
    DevtoolsEventClient.emit('counter-state', { count: next, history })
  }

  return {
    // A getter keeps `count` reactive for the components that read it
    get count() {
      return count
    },
    increment: () => update(count + 1),
    decrement: () => update(count - 1),
  }
}
