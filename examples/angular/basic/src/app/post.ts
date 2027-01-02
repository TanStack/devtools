import { HttpClient } from '@angular/common/http'
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
} from '@angular/core'
import { injectQuery } from '@tanstack/angular-query'
import { lastValueFrom } from 'rxjs'
import type { Post } from './types'

@Component({
  selector: 'app-post-details',
  template: `
    <h1>Post {{ postId() }}</h1>
    <a href="#" (click)="back.emit()">Back</a>
    @if (postQuery.isPending()) {
      <div class="update">Loading...</div>
    } @else if (postQuery.isError()) {
      <div>An error has occurred: {{ postQuery.error().message }}</div>
    } @else if (postQuery.data(); as post) {
      <h1>{{ post.title }}</h1>
      <p>{{ post.body }}</p>
      @if (postQuery.isFetching()) {
        <div class="update">Background Updating...</div>
      }
    }
  `,
  styles: `
    .update {
      font-weight: bold;
      color: green;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostDetails {
  readonly #http = inject(HttpClient)

  readonly postId = input.required<number>()
  readonly back = output<void>()

  readonly postQuery = injectQuery(() => ({
    queryKey: ['post', this.postId()],
    queryFn: () =>
      lastValueFrom(
        this.#http.get<Post>(
          `https://jsonplaceholder.typicode.com/posts/${this.postId()}`,
        ),
      ),
  }))
}
