import { onCleanup } from 'solid-js'
import { resolveSemanticTheme } from '../styles/semantic-theme'
import { css } from '../styles/use-styles'
import { createTheme } from './theme'

/**
 * The thickness of the handle in pixels.
 */
export const handleSize = 8

/**
 * Renders a bar that resizes a pane when it is dragged. With the keyboard, the arrow keys move it
 * by 10 pixels, and Home and End go to the limits.
 *
 * The handle does not keep the size itself: store what `onChange` reports and pass it back as
 * `value`.
 * @param props - The props accepted by `PanelResizeHandle`.
 * @returns The separator element.
 * @example
 * ```tsx
 * import { PanelResizeHandle } from '@tanstack/devtools-ui'
 * import { createSignal } from 'solid-js'
 *
 * function Sidebar() {
 *   const [width, setWidth] = createSignal(240)
 *
 *   return (
 *     <PanelResizeHandle
 *       label="Resize list"
 *       orientation="vertical"
 *       value={width()}
 *       min={160}
 *       max={480}
 *       onChange={setWidth}
 *     />
 *   )
 * }
 * ```
 */
export function PanelResizeHandle(props: {
  /**
   * The accessible name of the handle.
   */
  label: string
  /**
   * The direction of the bar itself. A `vertical` bar moves left and right, a `horizontal` one up
   * and down.
   */
  orientation: 'horizontal' | 'vertical'
  /**
   * The current size in pixels. It is limited to the range from `min` to `max`.
   */
  value: number
  /**
   * The smallest size in pixels.
   */
  min: number
  /**
   * The largest size in pixels.
   */
  max: number
  /**
   * Called with the new size in pixels while the handle is dragged or moved with the keyboard.
   */
  onChange: (next: number) => void
}) {
  const { theme } = createTheme()
  const vertical = () => props.orientation === 'vertical'
  const clamp = (value: number) =>
    Math.max(props.min, Math.min(props.max, value))
  const position = (event: PointerEvent) =>
    vertical() ? event.clientX : event.clientY
  let drag:
    | { target: HTMLElement; id: number; start: number; value: number }
    | undefined
  /**
   * Ends the current drag and gives up the pointer.
   * @param event - The event that ended the drag. It is ignored if it belongs to another pointer.
   * Without it, any drag ends.
   */
  function release(event?: PointerEvent) {
    if (!drag || (event && event.pointerId !== drag.id)) return
    const { target, id } = drag
    drag = undefined
    if (target.hasPointerCapture(id)) target.releasePointerCapture(id)
  }
  onCleanup(() => release())
  const styles = () => {
    const { color } = resolveSemanticTheme(theme())
    return css`
      flex: 0 0 ${handleSize}px;
      align-self: stretch;
      width: ${vertical() ? handleSize + 'px' : '100%'};
      height: ${vertical() ? '100%' : handleSize + 'px'};
      box-sizing: border-box;
      touch-action: none;
      user-select: none;
      cursor: ${vertical() ? 'col-resize' : 'row-resize'};
      background: linear-gradient(
        ${vertical() ? 'to right' : 'to bottom'},
        transparent 40%,
        ${color.border.control} 40% 60%,
        transparent 60%
      );
      &:focus-visible {
        outline: 2px solid ${color.border.focus};
        outline-offset: -2px;
      }
      @media (forced-colors: active) {
        &:focus-visible {
          outline-color: Highlight;
        }
      }
    `
  }
  return (
    <div
      role="separator"
      tabindex={0}
      data-tsd-separator="resize"
      class={styles()}
      aria-label={props.label}
      aria-orientation={props.orientation}
      aria-valuemin={props.min}
      aria-valuemax={props.max}
      aria-valuenow={clamp(props.value)}
      onKeyDown={(event) => {
        const current = clamp(props.value)
        let next: number
        switch (event.key) {
          case 'Home':
            next = props.min
            break
          case 'End':
            next = props.max
            break
          case vertical() ? 'ArrowLeft' : 'ArrowUp':
            next = current - 10
            break
          case vertical() ? 'ArrowRight' : 'ArrowDown':
            next = current + 10
            break
          default:
            return
        }
        event.preventDefault()
        props.onChange(clamp(next))
      }}
      onPointerDown={(event) => {
        if (drag || event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        drag = {
          target: event.currentTarget,
          id: event.pointerId,
          start: position(event),
          value: clamp(props.value),
        }
      }}
      onPointerMove={(event) => {
        if (drag && event.pointerId === drag.id)
          props.onChange(clamp(drag.value + position(event) - drag.start))
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    />
  )
}
