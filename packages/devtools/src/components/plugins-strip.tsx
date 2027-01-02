import { For, createEffect, createMemo, onCleanup } from 'solid-js'
import { PLUGIN_TITLE_CONTAINER_ID } from '../constants'
import {
  createCollapsed,
  createDevtoolsState,
  createPlugins,
  createStripDrag,
  createTheme,
} from '../context/use-devtools-context'
import { createStyles } from '../styles/use-styles'
import {
  WorkbenchSecondaryTab,
  WorkbenchSecondaryTabs,
} from './workbench-secondary-tabs'
import type { Accessor } from 'solid-js'

/**
 * How long an entry must be held before it can be dragged into the workspace, in
 * ms. Matches the pane tabs: a click opens, a press picks up.
 */
const DRAG_HOLD_MS = 500

/**
 * Renders the strip below the header that lists the plugins that are not open. A click opens a
 * plugin next to the open ones, and a long press picks it up to be dropped into the workspace.
 * @param props - Whether the panel is open, passed on to `name` functions as `devtoolsOpen`.
 * @returns The strip, with one tab for each closed plugin.
 */
export const PluginsStrip = (props: { isOpen: Accessor<boolean> }) => {
  const { plugins, activePlugins, toggleActivePlugins } = createPlugins()
  const { setState } = createDevtoolsState()
  const { beginStripDrag } = createStripDrag()
  const { setCollapsed } = createCollapsed()
  const { theme } = createTheme()
  const styles = createStyles()
  let suppressClick = false

  const selectPlugin = (pluginId: string) => {
    setState({ activeTab: 'plugins' })
    toggleActivePlugins(pluginId)
  }

  /**
   * Starts dragging an entry down into the workspace, which places its pane where you drop it
   * rather than appending it. The strip only announces the drag: the workspace owns the pane rects,
   * so it does the hit-testing and the commit.
   *
   * A drag is only declared once the press has been held for `DRAG_HOLD_MS`, so a plain click still
   * toggles the plugin. `suppressClick` swallows the click that follows a real drag, which would
   * otherwise immediately toggle it back off.
   * @param pluginId - The ID of the pressed plugin.
   * @param event - The `pointerdown` event. Only the main button starts a drag.
   */
  const startStripDrag = (pluginId: string, event: PointerEvent) => {
    // No `canDragToWorkspace()` gate: the workspace registers during its own
    // setup, so a press that lands before that would be dropped for no reason.
    // `beginStripDrag` is a no-op when nothing is listening, which is the same
    // outcome without the race.
    if (event.button !== 0) return
    // Reset per press. A drag that ends away from the entry produces no `click`
    // at all, so a flag left set from last time would swallow the next genuine
    // click — which is why opening a plugin started taking several attempts.
    suppressClick = false
    let latest = { x: event.clientX, y: event.clientY }

    // Held, not nudged. Same reasoning as the pane tabs: a click has to stay a
    // click, so only the hold hands the gesture over.
    const holdTimer = window.setTimeout(() => {
      suppressClick = true
      document.removeEventListener('pointermove', move)
      // The workspace takes it from here, with the current position, so nothing is
      // lost between the handover and its own listener going on.
      beginStripDrag(pluginId, latest)
    }, DRAG_HOLD_MS)

    const move = (moveEvent: PointerEvent) => {
      latest = { x: moveEvent.clientX, y: moveEvent.clientY }
    }
    const up = () => {
      window.clearTimeout(holdTimer)
      document.removeEventListener('pointermove', move)
      document.removeEventListener('pointerup', up)
    }
    document.addEventListener('pointermove', move)
    document.addEventListener('pointerup', up)
  }

  /**
   * Only the plugins that are not open. Once a plugin has a pane, that pane's own
   * tab is where you select and close it, so leaving a second control here for the
   * same thing is just two places to look.
   */
  const available = createMemo(() =>
    (plugins() ?? []).filter((plugin) => !activePlugins().includes(plugin.id!)),
  )

  /**
   * Fold the strip away once everything is open, and bring it back the moment a
   * plugin closes and returns to it. Only those two transitions are automatic, so
   * a deliberate fold or unfold in between is left alone.
   */
  createEffect(
    () => available().length === 0,
    (isEmpty, wasEmpty) => {
      if (isEmpty && wasEmpty === false) setCollapsed(true)
      if (!isEmpty && wasEmpty === true) setCollapsed(false)
    },
  )

  return (
    <WorkbenchSecondaryTabs
      ariaLabel="Plugin panels"
      dataTestId="plugins-strip"
    >
      <For each={available()}>
        {(plugin) => {
          let heading: HTMLHeadingElement | undefined

          const nameProps = () => ({
            name: plugin.name,
            theme: theme(),
            devtoolsOpen: props.isOpen(),
          })
          const renderName = ({
            name,
            ...renderProps
          }: ReturnType<typeof nameProps>): (() => void) | void => {
            if (!heading) return
            if (typeof name === 'string') {
              heading.textContent = name
              return
            }
            // A throw that escapes this effect halts the whole shell. It is
            // tried again when the name inputs next change.
            try {
              name(heading, renderProps)
            } catch (error) {
              console.error(
                `[TanStack Devtools] Failed to render title for plugin "${plugin.id}"`,
                error,
              )
              // The heading is the strip entry's only label, so it must not be
              // left empty.
              if (!heading.textContent) {
                const fallback = heading
                fallback.textContent = plugin.id!
                // Runs before the next attempt, so it starts from an empty
                // heading.
                return () => {
                  fallback.textContent = ''
                }
              }
            }
          }
          // Runs after the ref is set, and again when the name inputs change.
          createEffect(nameProps, renderName)
          onCleanup(() => {
            if (!heading) return
            try {
              plugin.destroyTitle?.(heading)
            } catch (error) {
              console.error(
                `[TanStack Devtools] Failed to clean up title for plugin "${plugin.id}"`,
                error,
              )
            }
          })

          return (
            <WorkbenchSecondaryTab
              ariaLabelledBy={`${PLUGIN_TITLE_CONTAINER_ID}-${plugin.id}`}
              pluginTitleControl
              // An entry only exists while its plugin is closed, so there is no
              // selected state to advertise: it is simply "open this".
              selected={false}
              onPointerDown={(event) => startStripDrag(plugin.id!, event)}
              onClick={() => {
                // Set by this same gesture if it turned into a drag, and cleared
                // by the next press, so it can never leak into a later click.
                if (suppressClick) return
                selectPlugin(plugin.id!)
              }}
            >
              <h3
                id={`${PLUGIN_TITLE_CONTAINER_ID}-${plugin.id}`}
                ref={(element) => {
                  heading = element
                }}
                style={
                  typeof plugin.name === 'function'
                    ? {
                        // Keeps the page's own `h3` styles out of a custom
                        // title. It also resets the color to black, so the
                        // theme color is taken back. `color` must come after
                        // `all`, which would reset it otherwise.
                        all: 'initial',
                        color: 'inherit',
                      }
                    : undefined
                }
                class={
                  typeof plugin.name === 'string'
                    ? styles().pluginTitleText
                    : undefined
                }
              />
            </WorkbenchSecondaryTab>
          )
        }}
      </For>
    </WorkbenchSecondaryTabs>
  )
}
