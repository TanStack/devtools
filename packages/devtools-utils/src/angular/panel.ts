import { computed, effect, signal, untracked } from '@angular/core'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { TanStackDevtoolsAngularPluginRenderFn } from './plugin'

/**
 * The props accepted by the panels of {@link createAngularPanel}: the theme, and whether the
 * devtools and the pane are shown.
 */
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
  update?: (props: TanStackDevtoolsPluginProps) => boolean | void
}

type CoreClassConstructor<
  TComponentProps extends DevtoolsPanelProps,
  TCoreDevtoolsClass extends BaseCorePanelClass,
> = new (props: TComponentProps) => TCoreDevtoolsClass

type AngularPanel<TComponentProps extends DevtoolsPanelProps> =
  () => TanStackDevtoolsAngularPluginRenderFn<TComponentProps>

/**
 * Tells a core class from a function that loads one, by its `prototype`. Arrow functions and async
 * functions have none.
 * @param o - The core class, or the function that loads it.
 * @returns `true` if `o` is the class itself.
 */
function isPanelClassConstructor<
  TComponentProps extends DevtoolsPanelProps,
  TCoreDevtoolsClass extends BaseCorePanelClass,
>(o: any): o is CoreClassConstructor<TComponentProps, TCoreDevtoolsClass> {
  return !!o.prototype
}

/**
 * Creates an Angular devtools panel that mounts a class-based devtools core into a `<div>`, and
 * unmounts it when the pane is removed.
 *
 * When an input changes, the inputs go to the `update` method of the core, which keeps its state. A
 * core without `update`, or one that returns `false` from it, is unmounted, and a new one is
 * mounted.
 * @param CoreClass - The class of the devtools core, or an arrow function that loads it each time
 * the panel is rendered. The constructor and `mount` both get the inputs.
 * @returns The panel to use as the `render` of a plugin, and a no-op panel that renders nothing,
 * for production.
 * @see {@link createAngularPlugin} to turn the panel into a plugin.
 * @example
 * ```ts
 * import { createAngularPanel, createAngularPlugin } from '@tanstack/devtools-utils/angular'
 *
 * const [MyPanel, NoOpPanel] = createAngularPanel(MyDevtoolsCore)
 *
 * const [MyPlugin, NoOpPlugin] = createAngularPlugin({
 *   name: 'My Store',
 *   render: MyPanel,
 * })
 * ```
 */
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

        let instance: TCoreDevtoolsClass | null = null
        let mountedProps: TanStackDevtoolsPluginProps | null = null
        const mountCore = (
          Core: CoreClassConstructor<
            TanStackDevtoolsPluginProps,
            TCoreDevtoolsClass
          >,
        ) => {
          const currentProps = untracked(props)
          instance = new Core(currentProps)
          instance.mount(panel, currentProps)
          mountedProps = currentProps
        }

        // Mount the core devtools once its class is resolved, with the props
        // the panel has then. The devtools host calls this render fn in an
        // injection context.
        const mountEffectRef = effect((onCleanup) => {
          const Core = ResolvedCoreClass()
          if (!Core) return
          untracked(() => mountCore(Core))
          onCleanup(() => {
            instance?.unmount()
            instance = null
            mountedProps = null
          })
        })

        // Pass new props to the mounted core devtools in place, so it keeps
        // its state. A core without `update`, or one whose `update` returns
        // `false` (for example, when its last mount failed), is unmounted and
        // a new one is mounted with the new props.
        const updateEffectRef = effect(() => {
          const currentProps = props()
          untracked(() => {
            const Core = ResolvedCoreClass()
            if (!Core || !instance || currentProps === mountedProps) return
            if (
              typeof instance.update === 'function' &&
              instance.update(currentProps) !== false
            ) {
              mountedProps = currentProps
              return
            }
            instance.unmount()
            // Drop the unmounted core devtools before constructing a new one,
            // so it is not unmounted again if that fails.
            instance = null
            mountedProps = null
            mountCore(Core)
          })
        })

        return () => {
          updateEffectRef.destroy()
          mountEffectRef.destroy()
        }
      },
    () => null,
  ] as const
}

/**
 * Checks whether two objects have the same keys with identical values, compared with `Object.is`.
 * @param a - The previous props.
 * @param b - The next props.
 * @returns `true` if no value changed.
 */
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
