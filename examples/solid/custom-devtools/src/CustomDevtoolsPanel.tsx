import { createSignal, onCleanup } from 'solid-js'
import { DevtoolsEventClient } from './eventClient.ts'

export default function CustomDevtoolsPanel() {
  const [counter, setCounter] = createSignal<{
    count: number
    history: Array<number>
  }>()

  // subscribe to the emitted event
  const cleanup = DevtoolsEventClient.on('counter-state', (e) => {
    setCounter(e.payload)
  })
  onCleanup(cleanup)

  return (
    <div>
      <div>counter state: {counter()?.count}</div>
      <div>counter history: {JSON.stringify(counter()?.history)}</div>
    </div>
  )
}
