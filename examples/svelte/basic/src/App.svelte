<script lang="ts">
  import { TanStackDevtools } from '@tanstack/svelte-devtools'
  import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query'
  import Post from './Post.svelte'
  import Posts from './Posts.svelte'
  import QueryDevtoolsPanel from './QueryDevtoolsPanel.svelte'
  import type { TanStackDevtoolsSveltePlugin } from '@tanstack/svelte-devtools'

  const queryClient = new QueryClient()

  let postId = $state<number>()

  const plugins: Array<TanStackDevtoolsSveltePlugin> = [
    {
      name: 'TanStack Query',
      component: QueryDevtoolsPanel,
      // Plugins are mounted outside of this component tree, so they can't read
      // the context of `QueryClientProvider`. Pass the client as a prop.
      props: { client: queryClient },
    },
  ]
</script>

<QueryClientProvider client={queryClient}>
  <h1>TanStack Devtools Svelte Basic Example</h1>
  <p>
    Open a post, then go back to the list. Each post you visit adds a query to
    the TanStack Query panel in the devtools.
  </p>
  {#if postId === undefined}
    <Posts onSelect={(id) => (postId = id)} />
  {:else}
    <Post {postId} onBack={() => (postId = undefined)} />
  {/if}
</QueryClientProvider>

<TanStackDevtools {plugins} />
