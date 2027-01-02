export type Post = {
  id: number
  title: string
  body: string
}

const baseUrl = 'https://jsonplaceholder.typicode.com/posts'

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Request failed: ${response.status}`)
  return response.json()
}

export const fetchPosts = () => fetchJson<Array<Post>>(`${baseUrl}?_limit=10`)

export const fetchPost = (id: number) => fetchJson<Post>(`${baseUrl}/${id}`)
