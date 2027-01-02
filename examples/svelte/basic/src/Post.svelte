<script lang="ts">
  import { createQuery } from '@tanstack/svelte-query'
  import { fetchPost } from './api'

  let { postId, onBack }: { postId: number; onBack: () => void } = $props()

  const post = createQuery(() => ({
    queryKey: ['post', postId],
    queryFn: () => fetchPost(postId),
  }))
</script>

<button type="button" onclick={onBack}>Back</button>
{#if post.isPending}
  <p>Loading...</p>
{:else if post.isError}
  <p>An error has occurred: {post.error.message}</p>
{:else}
  <h2>{post.data.title}</h2>
  <p>{post.data.body}</p>
  {#if post.isFetching}
    <p>Background updating...</p>
  {/if}
{/if}
