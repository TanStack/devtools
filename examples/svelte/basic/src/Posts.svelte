<script lang="ts">
  import { createQuery } from '@tanstack/svelte-query'
  import { fetchPosts } from './api'

  let { onSelect }: { onSelect: (id: number) => void } = $props()

  const posts = createQuery(() => ({
    queryKey: ['posts'],
    queryFn: fetchPosts,
  }))
</script>

<h2>Posts</h2>
{#if posts.isPending}
  <p>Loading...</p>
{:else if posts.isError}
  <p>An error has occurred: {posts.error.message}</p>
{:else}
  <ul>
    {#each posts.data as post (post.id)}
      <li>
        <button type="button" onclick={() => onSelect(post.id)}>
          {post.title}
        </button>
      </li>
    {/each}
  </ul>
{/if}
