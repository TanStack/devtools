import { computed, effect, signal, untracked } from '@angular/core'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { TanStackDevtoolsAngularPluginRenderFn } from './plugin'

export interface DevtoolsPanelProps extends TanStackDevtoolsPluginProps {
  [key: string]: any
}

interface BaseCorePanelClass {
  [key: string]: any
  mount: <T extends HTMLElement>(
    el: T,
    props: TanStackDevtoolsPluginProps,
  ) => void
  unmount: () => void
}

type CoreClassConstructor<
  TComponentProps extends DevtoolsPanelProps,
  TCoreDevtoolsClass extends BaseCorePanelClass,
> = new (props: TComponentProps) => TCoreDevtoolsClass

type AngularPanel<TComponentProps extends DevtoolsPanelProps> =
  () => TanStackDevtoolsAngularPluginRenderFn<TComponentProps>

function isPanelClassConstructor<
  TComponentProps extends DevtoolsPanelProps,
  TCoreDevtoolsClass extends BaseCorePanelClass,
>(o: any): o is CoreClassConstructor<TComponentProps, TCoreDevtoolsClass> {
  return !!o.prototype
}

export function createAngularPanel<
  TComponentProps extends DevtoolsPanelProps,
  TCoreDevtoolsClass extends BaseCorePanelClass,
>(
  CoreClass:
    | CoreClassConstructor<TanStackDevtoolsPluginProps, TCoreDevtoolsClass>
    | (() => Promise<
        CoreClassConstructor<TanStackDevtoolsPluginProps, TCoreDevtoolsClass>
      >),
): readonly [AngularPanel<TComponentProps>, AngularPanel<TComponentProps>] {
  return [
    () =>
      (inputs: () => TComponentProps, host: HTMLElement): (() => void) => {
        const panel = host.ownerDocument.createElement('div')
        panel.style.height = '100%'
        host.appendChild(panel)

        const isConstructor = isPanelClassConstructor<
          TComponentProps,
          TCoreDevtoolsClass
        >(CoreClass)
        const ResolvedCoreClass = signal<CoreClassConstructor<
          TanStackDevtoolsPluginProps,
          TCoreDevtoolsClass
        > | null>(isConstructor ? CoreClass : null)
        if (!isConstructor) {
          CoreClass().then((LoadedCoreClass) =>
            ResolvedCoreClass.set(LoadedCoreClass),
          )
        }

        // The devtools host updates `inputs` in place when the core renders
        // the pane again, for example when the theme or open state changes,
        // and also with new props of the same values, for example when the
        // devtools get new `plugins`: only a change of a value counts.
        const props = computed(() => inputs(), { equal: haveSameValues })

        // Like the React and Preact panels, mount a new core devtools when the
        // props change, after unmounting the previous one. The devtools host
        // calls this render fn in an injection context.
        const effectRef = effect((onCleanup) => {
          const Core = ResolvedCoreClass()
          const currentProps = props()
          if (!Core) return
          untracked(() => {
            const instance = new Core(currentProps)
            instance.mount(panel, currentProps)
            onCleanup(() => instance.unmount())
          })
        })

        return () => effectRef.destroy()
      },
    () => null,
  ] as const
}

function haveSameValues(a: object, b: object) {
  const aKeys = Object.keys(a)
  return (
    aKeys.length === Object.keys(b).length &&
    aKeys.every(
      (key) =>
        Object.hasOwn(b, key) &&
        Object.is(a[key as keyof typeof a], b[key as keyof typeof b]),
    )
  )
}
