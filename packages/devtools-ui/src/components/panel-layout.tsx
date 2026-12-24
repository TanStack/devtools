import {
  For,
  Show,
  children,
  createMemo,
  createSignal,
  onCleanup,
  onSettled,
} from 'solid-js'
import { resolveSemanticTheme } from '../styles/semantic-theme'
import { css } from '../styles/use-styles'
import { MainPanel } from './main-panel'
import { PanelResizeHandle, handleSize } from './panel-resize-handle'
import { createTheme } from './theme'
import type { JSX } from '@solidjs/web'

/**
 * The props accepted by `ListDetailPanel`, which `MultiColumnPanel` accepts as well.
 */
type PanelProps = {
  /**
   * The content above the toolbar.
   */
  header?: JSX.Element
  /**
   * The controls between the header and the panes.
   */
  toolbar?: JSX.Element
  /**
   * The content of the list pane. The pane is left out when this is empty.
   */
  list?: JSX.Element
  /**
   * The content of the details pane. The pane is left out when this is empty.
   */
  details?: JSX.Element
  /**
   * The content below the panes.
   */
  footer?: JSX.Element
  /**
   * How the panel gets its height. It fills its parent when `embedded`, or when `height` is not
   * set. Otherwise, `standalone` gives it the height set by `height`.
   * @defaultValue 'embedded'
   */
  mode?: 'embedded' | 'standalone'
  /**
   * The height in pixels in `standalone` mode. It is at least 100, or more if the header, toolbar,
   * footer and a small part of the panes need it, and at most the height of the window.
   */
  height?: number
  /**
   * Adds a handle at the bottom edge in `standalone` mode when `height` is set, and is called with
   * the new height in pixels while it is moved. Store it and pass it back as `height`.
   */
  onHeightChange?: (pixels: number) => void
  /**
   * Set this to `true` to add a padding of 16 pixels around the content.
   * @defaultValue false
   */
  withPadding?: boolean
  /**
   * Set this to `true` to put handles between the panes that change their widths. There are none
   * while the panes are stacked.
   * @defaultValue false
   */
  resizable?: boolean
}

const paneNames = ['overview', 'list', 'details', 'auxiliary'] as const
const minimum = 160
const minimumPaneHeight = 40

/**
 * Renders a panel with a list next to the details of the selected item. In a narrow panel, the
 * details move below the list.
 * @param props - The props accepted by `ListDetailPanel`.
 * @returns The panel, wrapped in an element that sets its height.
 * @example
 * ```tsx
 * import { ListDetailPanel, PanelDetails, PanelHeader, PanelRow } from '@tanstack/devtools-ui'
 *
 * <ListDetailPanel
 *   header={<PanelHeader title="Queries" />}
 *   list={<PanelRow id="todos" label="todos" selected />}
 *   details={<PanelDetails title="todos" />}
 *   resizable
 * />
 * ```
 */
export function ListDetailPanel(props: PanelProps) {
  return <MultiColumnPanel {...props} />
}

/**
 * Renders a panel with up to four panes side by side: overview, list, details and auxiliary. The
 * panes are stacked when the panel is narrower than 480 pixels, or than 168 pixels per pane.
 * @param props - The props accepted by `MultiColumnPanel`.
 * @returns The panel, wrapped in an element that sets its height.
 */
export function MultiColumnPanel(
  props: PanelProps & {
    /**
     * The content of the first pane. The pane is left out when this is empty.
     */
    overview?: JSX.Element
    /**
     * The content of the last pane. The pane is left out when this is empty.
     */
    auxiliary?: JSX.Element
  },
) {
  const { theme } = createTheme()
  const tokens = () => resolveSemanticTheme(theme())
  const slots = {
    overview: children(() => props.overview),
    list: children(() => props.list),
    details: children(() => props.details),
    auxiliary: children(() => props.auxiliary),
  }
  const toolbar = children(() => props.toolbar)
  const visible = (slot: ReturnType<typeof children>) =>
    slot
      .toArray()
      .some((item) => item != null && typeof item !== 'boolean' && item !== '')
  const panes = createMemo(() =>
    paneNames.filter((name) => visible(slots[name])),
  )
  const [controlsHeight, setControlsHeight] = createSignal(0)
  let controls!: HTMLDivElement
  let footer!: HTMLDivElement
  let content!: HTMLDivElement
  const [width, setWidth] = createSignal(0)
  const [limit, setLimit] = createSignal(0)
  let row!: HTMLDivElement
  let observer: ResizeObserver | undefined
  onSettled(() => {
    const view = row.ownerDocument.defaultView
    const panel = content.parentElement!
    const measure = () => {
      const style = view?.getComputedStyle(panel)
      setControlsHeight(
        Math.ceil(
          controls.getBoundingClientRect().height +
            footer.getBoundingClientRect().height +
            (parseFloat(style?.paddingTop ?? '') || 0) +
            (parseFloat(style?.paddingBottom ?? '') || 0),
        ),
      )
      setWidth(row.clientWidth)
      setLimit(view?.innerHeight ?? 0)
    }
    measure()
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure)
      observer.observe(controls)
      observer.observe(footer)
      observer.observe(panel)
      observer.observe(row)
      observer.observe(row.ownerDocument.documentElement)
    }
    view?.addEventListener('resize', measure)
    return () => view?.removeEventListener('resize', measure)
  })
  onCleanup(() => observer?.disconnect())
  const stacked = () =>
    width() < Math.max(480, panes().length * (minimum + handleSize))
  const resize = () => props.resizable && !stacked()
  const available = () =>
    width() - (panes().length - 1) * (resize() ? handleSize : 1)
  const count = createMemo(() => panes().length)
  const [shares, setShares] = createSignal(() =>
    Array.from({ length: count() }, () => 1 / count()),
  )
  const extra = () => Math.max(0, available() - minimum * panes().length)
  const size = (index: number) => minimum + extra() * shares()[index]!
  /**
   * Resizes a pane and gives or takes the difference from the next one.
   * @param index - The position of the pane.
   * @param next - The new width in pixels.
   */
  function change(index: number, next: number) {
    const result = shares().slice()
    const delta = (next - size(index)) / extra()
    result[index] = result[index]! + delta
    result[index + 1] = result[index + 1]! - delta
    setShares(result)
  }
  const standalone = () =>
    props.mode === 'standalone' && props.height !== undefined
  const rowMinimum = () => {
    const rows = stacked() ? count() : Math.min(1, count())
    return rows * minimumPaneHeight + Math.max(0, rows - 1)
  }
  const minimumHeight = () =>
    Math.max(
      100,
      controlsHeight() + rowMinimum() + (props.onHeightChange ? handleSize : 0),
    )
  const height = () =>
    Math.min(limit() || Infinity, Math.max(minimumHeight(), props.height ?? 0))
  return (
    <div
      style={{
        height: standalone() ? height() + 'px' : '100%',
        'min-width': '0',
      }}
    >
      <MainPanel
        withPadding={props.withPadding}
        class={css`
          &[data-tsd-surface] {
            display: flex;
            flex-direction: column;
            overflow: hidden;
            box-sizing: border-box;
            overflow-wrap: anywhere;
          }
        `}
      >
        <div
          ref={content}
          style={{
            display: 'flex',
            'flex-direction': 'column',
            flex: '1 1 0',
            'min-height': '0',
            overflow: 'auto',
          }}
        >
          <div ref={controls} style={{ flex: 'none', display: 'flow-root' }}>
            {props.header}
            <Show when={visible(toolbar)}>
              <div
                class={css`
                  display: flex;
                  flex-wrap: wrap;
                  gap: ${tokens().gap.control};
                  align-items: center;
                `}
              >
                {toolbar()}
              </div>
            </Show>
          </div>
          <div
            ref={row}
            style={{
              display: 'flex',
              flex: '1 1 0',
              'min-height': rowMinimum() + 'px',
              'flex-direction': stacked() ? 'column' : 'row',
            }}
          >
            <For each={panes()}>
              {(name, index) => (
                <>
                  <div
                    data-tsd-pane={name}
                    tabindex={0}
                    style={{
                      overflow: 'auto',
                      'overscroll-behavior': 'contain',
                      'min-width': '0',
                      'min-height': '0',
                      flex: resize() ? '0 0 ' + size(index()) + 'px' : '1 1 0',
                    }}
                  >
                    {slots[name]()}
                  </div>
                  <Show when={index() < panes().length - 1}>
                    <Show
                      when={resize()}
                      fallback={
                        <div
                          data-tsd-separator
                          style={{
                            flex: '0 0 1px',
                            'box-sizing': 'border-box',
                            [stacked() ? 'border-top' : 'border-left']:
                              '1px solid ' + tokens().color.border.decorative,
                          }}
                        />
                      }
                    >
                      <PanelResizeHandle
                        label={'Resize ' + name}
                        orientation="vertical"
                        min={minimum}
                        max={size(index()) + size(index() + 1) - minimum}
                        value={size(index())}
                        onChange={(next) => change(index(), next)}
                      />
                    </Show>
                  </Show>
                </>
              )}
            </For>
          </div>
          <div ref={footer} style={{ flex: 'none', display: 'flow-root' }}>
            {props.footer}
          </div>
        </div>
        <Show
          when={
            standalone() && props.onHeightChange && limit() > minimumHeight()
          }
        >
          <PanelResizeHandle
            label="Resize panel"
            orientation="horizontal"
            min={minimumHeight()}
            max={limit()}
            value={height()}
            onChange={(next) => props.onHeightChange?.(next)}
          />
        </Show>
      </MainPanel>
    </div>
  )
}
