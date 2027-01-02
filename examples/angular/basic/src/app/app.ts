import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { TanStackDevtools } from '@tanstack/angular-devtools'
import { PostDetails } from './post'
import { PostsList } from './posts'
import type { TanStackDevtoolsAngularPlugin } from '@tanstack/angular-devtools'

@Component({
  selector: 'app-root',
  imports: [PostDetails, PostsList, TanStackDevtools],
  template: `
    <h1>Angular Query - Basic</h1>
    <p>
      As you visit the posts below, you will notice them in a loading state the
      first time you load them. However, after you return to this list and click
      on any posts you have already visited again, you will see them load
      instantly and background refresh right before your eyes!
      <strong>
        (You may need to throttle your network speed to simulate longer loading
        sequences)
      </strong>
    </p>

    @if (postId(); as id) {
      <app-post-details [postId]="id" (back)="postId.set(undefined)" />
    } @else {
      <app-posts-list (selectPost)="postId.set($event)" />
    }

    @defer (when true) {
      <tanstack-devtools [plugins]="plugins()" />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  readonly postId = signal<number | undefined>(undefined)

  readonly plugins = signal<TanStackDevtoolsAngularPlugin[]>([
    {
      name: 'TanStack Query',
      render: () => import('./devtools/query-devtools-panel'),
    },
  ])
}
