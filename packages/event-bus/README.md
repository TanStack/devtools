# @tanstack/devtools-event-bus

This package is still under active development and might have breaking changes in the future. Please use it with caution.

## General Usage

### Server Event Bus

```tsx
import { ServerEventBus } from '@tanstack/devtools-event-bus/server'
// Start the server event bus
const devtoolsServer = new ServerEventBus()

// `start` rejects if the server cannot listen, for example on an unknown host
devtoolsServer.start().catch((error) => {
  console.error('The event bus failed to start:', error)
})

export { devtoolsServer }
```

### Client Event Bus

```ts
import { ClientEventBus } from '@tanstack/devtools-event-bus/client'
// Start the client event bus
const devtoolsClient = new ClientEventBus()

devtoolsClient.start()

export { devtoolsClient }
```

## Plugins

Check out @tanstack/devtools-event-client for more information on how to create plugins for the event bus.
