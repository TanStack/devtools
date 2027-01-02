import { HttpClient } from '@angular/common/http'
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  output,
} from '@angular/core'
import { injectQuery, QueryClient } from '@tanstack/angular-query'
import { lastValueFrom } from 'rxjs'
import type { Post } from './types'

@Component({
  selector: 'app-posts-list',
  template: `
    <h1>Posts</h1>
    @if (postsQuery.isPending()) {
      <div>Loading...</div>
    } @else if (postsQuery.isError()) {
      <div>An error has occurred: {{ postsQuery.error().message }}</div>
    } @else {
      <ul>
        @for (post of postsQuery.data(); track post.id) {
          <li>
            <a
              href="#"
              [class.visited]="isVisited(post.id)"
              (click)="selectPost.emit(post.id)"
              >{{ post.title }}</a
            >
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .visited {
      font-weight: bold;
      color: green;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostsList {
  readonly #http = inject(HttpClient)
  readonly #queryClient = inject(QueryClient)

  readonly selectPost = output<number>()

  readonly postsQuery = injectQuery(() => ({
    queryKey: ['posts'],
    queryFn: () =>
      lastValueFrom(
        this.#http.get<Post[]>('https://jsonplaceholder.typicode.com/posts'),
      ),
  }))

  // A post that was visited is in the query cache
  isVisited(id: number) {
    return this.#queryClient.getQueryData(['post', id]) !== undefined
  }
}
