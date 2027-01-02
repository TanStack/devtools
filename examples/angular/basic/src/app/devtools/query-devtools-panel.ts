import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
} from '@angular/core'
import { injectDevtoolsPanel } from '@tanstack/angular-query-devtools/devtools-panel'

@Component({
  selector: 'query-devtools-panel',
  template: '',
  host: { style: 'display: block; height: 100%' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class QueryDevtoolsPanel {
  readonly #elementRef = inject<ElementRef<HTMLElement>>(ElementRef)

  // Automatically added
  readonly theme = input<'light' | 'dark'>()

  constructor() {
    injectDevtoolsPanel(() => ({
      hostElement: this.#elementRef,
      theme: this.theme(),
    }))
  }
}
