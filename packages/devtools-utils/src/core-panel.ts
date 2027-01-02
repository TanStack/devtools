import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'

/**
 * An instance of a devtools core class, as the panels mount it. The ones with an `update` method get
 * new props through it, and keep their state unless it returns `false`.
 * @template TProps - The type of the props the panel passes to the core.
 */
export interface CorePanel<TProps = TanStackDevtoolsPluginProps> {
  /**
   * Renders the devtools into `el`.
   */
  mount: (el: HTMLElement, props: TProps) => void
  /**
   * Removes the devtools from the element they are mounted into.
   */
  unmount: () => void
  /**
   * Passes new props to the mounted devtools. It returns `false` if it could not apply them.
   */
  update?: (props: TProps) => boolean | void
}
