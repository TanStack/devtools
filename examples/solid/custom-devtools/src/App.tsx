import { createCounter } from './counter'

export default function App() {
  const { count, increment, decrement } = createCounter()

  return (
    <div>
      <h1>Custom plugins</h1>
      <h2>Count: {count()}</h2>
      <div style={{ display: 'flex', gap: '4px' }}>
        <button type="button" onClick={increment}>
          + increase
        </button>
        <button type="button" onClick={decrement}>
          − decrease
        </button>
      </div>
    </div>
  )
}
