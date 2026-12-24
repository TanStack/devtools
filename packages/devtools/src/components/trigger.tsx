import clsx from 'clsx'
import {
  Show,
  createEffect,
  createMemo,
  createSignal,
  flush,
  onCleanup,
} from 'solid-js'
import { createDevtoolsSettings } from '../context/use-devtools-context'
import { createStyles } from '../styles/use-styles'
import {
  HOT_CORNER_HOLD_MS,
  HOT_CORNER_SNAP,
  TRIGGER_EDGE_TAB_LENGTH,
  TRIGGER_EDGE_TAB_PAD,
  TRIGGER_TOOLTIP_MS,
} from '../utils/constants'
import { nativeListener } from '../utils/native-listener'
import { TanStackTriggerMark } from './tanstack-trigger-mark'
import type { Accessor } from 'solid-js'
import type {
  DevtoolsStore,
  TriggerCoords,
  TriggerCorner,
  TriggerEdge,
} from '../context/devtools-store'

// --- Throw physics (pure, unit-tested in trigger.test.tsx) ---
const FRICTION = 0.95 // velocity retained each frame
const RESTITUTION = 0.5 // velocity retained after a wall bounce
const MIN_SPEED = 0.1 // px/frame below which the throw stops
const DRAG_THRESHOLD = 4 // px of movement before a press counts as a drag
const DIRECTION_DEADZONE = 8 // px below which a nudge has no directional intent
const DIRECTION_AXIS_RATIO = 0.5 // an axis only reads as intent at half the dominant one
const PADDING_RATIO = 0.5 // matches size[2] = --tsrd-font-size * 0.5

type Bounds = { minX: number; minY: number; maxX: number; maxY: number }

// The visible viewport without scrollbars. `innerWidth`/`innerHeight` include
// them, which put the trigger under a page scrollbar. Falls back to the inner
// size where the root reports no layout (jsdom).
const viewportWidth = () =>
  document.documentElement.clientWidth || window.innerWidth
const viewportHeight = () =>
  document.documentElement.clientHeight || window.innerHeight

/**
 * Limits a number to a range.
 * @param value - The number to limit.
 * @param min - The lower end, which wins if it is above `max`.
 * @param max - The upper end.
 * @returns The number, or the end it is beyond.
 */
export const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value))

/**
 * Finds the corner the trigger is close enough to for pinning it there.
 * @param coords - The position of the trigger in pixels.
 * @param b - The range the trigger can move in.
 * @param snap - The largest distance from the corner in pixels, for each axis.
 * @returns The corner, or `null` if none is close enough on both axes.
 */
export const cornerAt = (
  { x, y }: TriggerCoords,
  b: Bounds,
  snap = HOT_CORNER_SNAP,
): TriggerCorner | null => {
  const vertical =
    y - b.minY <= snap ? 'top' : b.maxY - y <= snap ? 'bottom' : null
  const horizontal =
    x - b.minX <= snap ? 'left' : b.maxX - x <= snap ? 'right' : null
  return vertical && horizontal ? `${vertical}-${horizontal}` : null
}

/**
 * Computes the position of a trigger that is pinned to a corner.
 * @param corner - The corner it is pinned to.
 * @param b - The range the trigger can move in.
 * @returns The position in pixels.
 */
export const cornerCoords = (
  corner: TriggerCorner,
  b: Bounds,
): TriggerCoords => ({
  x: clamp(corner.endsWith('left') ? b.minX : b.maxX, b.minX, b.maxX),
  y: clamp(corner.startsWith('top') ? b.minY : b.maxY, b.minY, b.maxY),
})

/**
 * Determines which corner a nudge (dx, dy) points toward in magnetic mode, from wherever the
 * trigger currently sits. A tiny move is enough: the corner is read from the direction alone, not
 * from the distance to any actual corner.
 *
 * Intent is judged per axis relative to the dominant one, not against a flat pixel threshold: a
 * long drag "up" always carries some sideways wander, and absolute thresholds read that wander as a
 * deliberate horizontal move. An axis that falls short keeps whichever side of `fallback` it
 * already had.
 * @param dx - The horizontal movement. Negative is left.
 * @param dy - The vertical movement. Negative is up.
 * @param fallback - The corner to use for an axis without intent. With `null`, that is bottom or
 * right.
 * @param deadzone - The movement up to which an axis has no intent, in the unit of `dx` and `dy`.
 * @returns The corner, or `fallback` if neither axis leaves the deadzone.
 */
export const directionCorner = (
  dx: number,
  dy: number,
  fallback: TriggerCorner | null,
  deadzone = DIRECTION_DEADZONE,
): TriggerCorner | null => {
  const ax = Math.abs(dx)
  const ay = Math.abs(dy)
  if (ax <= deadzone && ay <= deadzone) return fallback
  const vertical =
    ay > deadzone && ay >= ax * DIRECTION_AXIS_RATIO
      ? dy < 0
        ? 'top'
        : 'bottom'
      : (fallback?.startsWith('top') ?? false)
        ? 'top'
        : 'bottom'
  const horizontal =
    ax > deadzone && ax >= ay * DIRECTION_AXIS_RATIO
      ? dx < 0
        ? 'left'
        : 'right'
      : (fallback?.endsWith('left') ?? false)
        ? 'left'
        : 'right'
  return `${vertical}-${horizontal}`
}

/**
 * Returns the corner of the viewport quadrant the trigger sits in. It is the magnetic fallback for
 * an unpinned trigger, so an axis with no intent holds the side it is already on instead of always
 * reading as right/bottom.
 * @param coords - The position of the trigger in pixels.
 * @param size - The size of the trigger without its hover and press scale. Its center decides.
 * @param viewport - The size of the viewport.
 * @returns The corner of that quadrant.
 */
export const quadrantCorner = (
  { x, y }: TriggerCoords,
  size: { width: number; height: number },
  viewport: { width: number; height: number },
): TriggerCorner => {
  const vertical = y + size.height / 2 < viewport.height / 2 ? 'top' : 'bottom'
  const horizontal = x + size.width / 2 < viewport.width / 2 ? 'left' : 'right'
  return `${vertical}-${horizontal}`
}

/**
 * Determines which viewport edge the trigger's centre has crossed, if any. Horizontal wins at a
 * corner so the tab docks to a side edge rather than the top/bottom strip a diagonal fling happened
 * to reach last.
 * @param coords - The position of the trigger in pixels.
 * @param size - The size of the trigger without its hover and press scale.
 * @param viewport - The size of the viewport.
 * @returns The edge, or `null` if the centre is on screen.
 */
export const offScreenEdge = (
  { x, y }: TriggerCoords,
  size: { width: number; height: number },
  viewport: { width: number; height: number },
): TriggerEdge | null => {
  const cx = x + size.width / 2
  const cy = y + size.height / 2
  if (cx <= 0) return 'left'
  if (cx >= viewport.width) return 'right'
  if (cy <= 0) return 'top'
  if (cy >= viewport.height) return 'bottom'
  return null
}

// Base chevron points right; rotate to aim back into the screen from the edge.
const CHEVRON_ROTATION: Record<TriggerEdge, number> = {
  left: 0,
  top: 90,
  right: 180,
  bottom: 270,
}

const EdgeTabChevron = (props: { edge: TriggerEdge }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 12 12"
    width="12"
    height="12"
    fill="none"
    aria-hidden="true"
    style={{ transform: `rotate(${CHEVRON_ROTATION[props.edge]}deg)` }}
  >
    <path
      d="M4.5 2.5L8 6l-3.5 3.5"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
)

/**
 * Advances one axis by its velocity for a single frame, bouncing off the [min, max] walls with
 * damping.
 * @param pos - The position in pixels.
 * @param vel - The velocity in pixels per frame.
 * @param min - The lower wall.
 * @param max - The upper wall.
 * @returns The new position and velocity.
 */
export const stepAxis = (
  pos: number,
  vel: number,
  min: number,
  max: number,
): { pos: number; vel: number } => {
  let p = pos + vel
  let v = vel * FRICTION
  if (p <= min) {
    p = min
    v = -v * RESTITUTION
  } else if (p >= max) {
    p = max
    v = -v * RESTITUTION
  }
  return { pos: p, vel: v }
}

/**
 * Converts one axis from pixels to a percent (0-100) of the free space between the two walls. The
 * stored spot is a percent, so it maps back into view at any window size.
 * @param pos - The position in pixels.
 * @param min - The lower wall.
 * @param max - The upper wall.
 * @returns The percent, or 0 if there is no free space.
 */
export const toPercent = (pos: number, min: number, max: number) =>
  max > min ? clamp(((pos - min) / (max - min)) * 100, 0, 100) : 0

/**
 * Converts one axis from a stored percent back to pixels, the reverse of {@link toPercent}.
 * @param percent - The position in percent, limited to 0-100.
 * @param min - The lower wall.
 * @param max - The upper wall.
 * @returns The position in pixels, or `min` if there is no free space.
 */
export const toPixels = (percent: number, min: number, max: number) =>
  min + (Math.max(max, min) - min) * (clamp(percent, 0, 100) / 100)

/**
 * Renders the button that opens the devtools. In floating mode it can be dragged, thrown, pinned to
 * a corner, or docked to a screen edge as a slim tab, and its place is saved in the settings.
 * @param props - The open state, and the function that changes it.
 * @returns The button or the docked tab, or nothing when `triggerHidden` is set.
 */
export const Trigger = (props: {
  isOpen: Accessor<boolean>
  setIsOpen: (isOpen: boolean) => void
}) => {
  const { settings, setSettings } = createDevtoolsSettings()
  const [containerRef, setContainerRef] = createSignal<HTMLElement>()
  const [buttonRef, setButtonRef] = createSignal<HTMLButtonElement>()
  // On-screen pixels, used by drag and throw. The stored `triggerCoords` is a
  // percent of the free space, see `persist` and `placeFromSettings`.
  const [coords, setCoords] = createSignal<TriggerCoords | null>(null)
  // Follow the stored corner/edge (local writes win until settings change;
  // `persist` writes them back).
  const [pinnedCorner, setPinnedCorner] = createSignal<TriggerCorner | null>(
    () => settings().triggerCorner ?? null,
  )
  const [hotCorner, setHotCorner] = createSignal<TriggerCorner | null>(null)
  const [dockedEdge, setDockedEdge] = createSignal<TriggerEdge | null>(
    () => settings().triggerEdge ?? null,
  )
  const [hoverEdge, setHoverEdge] = createSignal<TriggerEdge | null>(null)
  const [tooltipVisible, setTooltipVisible] = createSignal(false)
  const [magneticMode, setMagneticMode] = createSignal(false)
  const [shiftMagnetic, setShiftMagnetic] = createSignal(false)
  const styles = createStyles()

  const isFloating = createMemo(() => settings().triggerMode === 'floating')
  const docked = createMemo(() => isFloating() && dockedEdge() !== null)
  const shownEdge = createMemo(() =>
    isFloating() ? (dockedEdge() ?? hoverEdge()) : null,
  )
  const magneticActive = createMemo(() => magneticMode() || shiftMagnetic())

  const buttonStyle = createMemo(() => {
    return clsx(
      styles().mainCloseBtn,
      // Keep the fixed-position class until floating coords are seeded, so the
      // seed reads the trigger's real on-screen spot (not the unpositioned
      // static-flow position) and the hand-off to inline left/top is seamless.
      (!isFloating() || !coords()) &&
        styles().mainCloseBtnPosition(settings().position),
      !settings().customTrigger && styles().mainCloseBtnDefault,
      styles().mainCloseBtnAnimation(props.isOpen(), settings().hideUntilHover),
      isFloating() && styles().mainCloseBtnFloating,
      isFloating() && magneticActive() && styles().mainCloseBtnMagnetic,
    )
  })

  // Padding away from the edges, matching the fixed trigger's offset (size[2]).
  const edgePadding = (el: HTMLElement) => {
    const fontSize = parseFloat(
      getComputedStyle(el).getPropertyValue('--tsrd-font-size'),
    )
    return (Number.isFinite(fontSize) ? fontSize : 16) * PADDING_RATIO
  }

  // offsetWidth/Height ignore the hover and press scale, so the size does not
  // change during a drag. A size from getBoundingClientRect does.
  const layoutSize = (el: HTMLElement) => ({
    width: el.offsetWidth,
    height: el.offsetHeight,
  })

  const bounds = (el: HTMLElement): Bounds => {
    const pad = edgePadding(el)
    const size = layoutSize(el)
    return {
      minX: pad,
      minY: pad,
      maxX: viewportWidth() - size.width - pad,
      maxY: viewportHeight() - size.height - pad,
    }
  }

  // --- drag state (non-reactive; only `coords` drives rendering) ---
  let dragging = false
  let moved = false
  let startX = 0
  let startY = 0
  let startPosX = 0
  let startPosY = 0
  let lastX = 0
  let lastY = 0
  let lastT = 0
  let vx = 0
  let vy = 0
  let raf: number | undefined
  let activePointer: number | undefined
  let startPinnedCorner: TriggerCorner | null = null
  let holdTimer: ReturnType<typeof setTimeout> | undefined
  let snoozedCorner: TriggerCorner | null = null
  let tooltipShowTimer: ReturnType<typeof setTimeout> | undefined
  let tooltipHideTimer: ReturnType<typeof setTimeout> | undefined

  const cancelThrow = () => {
    if (raf !== undefined) {
      cancelAnimationFrame(raf)
      raf = undefined
    }
  }

  const hideTooltip = () => {
    clearTimeout(tooltipShowTimer)
    clearTimeout(tooltipHideTimer)
    tooltipShowTimer = undefined
    tooltipHideTimer = undefined
    setTooltipVisible(false)
  }

  // Pointer capture keeps a drag alive after the pointer outruns the button,
  // and an edge preview drops the button out of hit-testing entirely — both
  // fire a hover-out that must not pull the tooltip out from under the drag.
  const hideTooltipUnlessDragging = () => {
    if (!dragging) hideTooltip()
  }

  // The hint reads once and then only blocks the view of the drag it explains.
  const showTooltip = () => {
    hideTooltip()
    setTooltipVisible(true)
    tooltipHideTimer = setTimeout(
      () => setTooltipVisible(false),
      TRIGGER_TOOLTIP_MS,
    )
  }

  const scheduleTooltip = () => {
    hideTooltip()
    tooltipShowTimer = setTimeout(showTooltip, 400)
  }

  const cancelHold = () => {
    if (holdTimer !== undefined) {
      clearTimeout(holdTimer)
      holdTimer = undefined
    }
  }

  const armHoldTimer = () => {
    cancelHold()
    holdTimer = setTimeout(() => {
      holdTimer = undefined
      snoozedCorner = hotCorner()
      setHotCorner(null)
    }, HOT_CORNER_HOLD_MS)
  }

  const persist = () => {
    // Callers set the signals this reads in the same handler, and Solid 2
    // applies writes on flush.
    flush()
    const el = buttonRef()
    const current = coords()
    const b = el && bounds(el)
    setSettings({
      triggerCoords:
        b && current
          ? {
              x: toPercent(current.x, b.minX, b.maxX),
              y: toPercent(current.y, b.minY, b.maxY),
            }
          : settings().triggerCoords,
      triggerCorner: pinnedCorner() ?? undefined,
      triggerEdge: dockedEdge() ?? undefined,
    })
  }

  const hideToEdge = (edge: TriggerEdge) => {
    setPinnedCorner(null)
    setHotCorner(null)
    setHoverEdge(null)
    setDockedEdge(edge)
    persist()
  }

  const edgeOffScreen = (c: TriggerCoords, el: HTMLElement) =>
    offScreenEdge(c, layoutSize(el), {
      width: viewportWidth(),
      height: viewportHeight(),
    })

  const edgeTabStyle = (edge: TriggerEdge) => {
    const vertical = edge === 'left' || edge === 'right'
    const current = coords()
    const viewport = vertical ? viewportHeight() : viewportWidth()
    const max = Math.max(
      TRIGGER_EDGE_TAB_PAD,
      viewport - TRIGGER_EDGE_TAB_LENGTH - TRIGGER_EDGE_TAB_PAD,
    )
    // After a reload while docked there are no pixels yet: use the stored
    // percent along the edge.
    const stored = settings().triggerCoords
    const along =
      (vertical ? current?.y : current?.x) ??
      toPixels(
        (vertical ? stored?.y : stored?.x) ?? 50,
        TRIGGER_EDGE_TAB_PAD,
        max,
      )
    const pos = clamp(along, TRIGGER_EDGE_TAB_PAD, max)
    return vertical ? { top: `${pos}px` } : { left: `${pos}px` }
  }

  // Where an axis with no directional intent falls back to: the corner the
  // drag started pinned at, or failing that the quadrant it started in.
  const magneticFallback = (el: HTMLElement) =>
    startPinnedCorner ??
    quadrantCorner({ x: startPosX, y: startPosY }, layoutSize(el), {
      width: viewportWidth(),
      height: viewportHeight(),
    })

  const pinTo = (corner: TriggerCorner, el: HTMLElement) => {
    setPinnedCorner(corner)
    setHotCorner(null)
    setCoords(cornerCoords(corner, bounds(el)))
    persist()
  }

  const releaseCapture = () => {
    const el = buttonRef()
    if (activePointer !== undefined && el?.hasPointerCapture(activePointer))
      el.releasePointerCapture(activePointer)
    activePointer = undefined
  }

  /**
   * Abandons the gesture when Escape is pressed: a drag goes back to where it was picked up (pin
   * and all), a throw stops where it is rather than rewinding a flight the user has already
   * watched.
   * @returns Whether there was anything to undo.
   */
  const cancelGesture = () => {
    if (dragging) {
      dragging = false
      vx = 0
      vy = 0
      cancelHold()
      hideTooltip()
      snoozedCorner = null
      setHoverEdge(null)
      setShiftMagnetic(false)
      releaseCapture()
      setHotCorner(null)
      setPinnedCorner(startPinnedCorner)
      setCoords({ x: startPosX, y: startPosY })
      persist()
      return true
    }
    if (raf !== undefined) {
      cancelThrow()
      setShiftMagnetic(false)
      setHotCorner(null)
      persist()
      return true
    }
    return false
  }

  const startThrow = () => {
    cancelThrow()
    // A throw keeps the corner its launch pointed at: friction shrinks the
    // velocity every frame, so re-reading direction from it would end the
    // throw on whatever rounding noise outlived the real motion.
    const launched = buttonRef()
    const thrownCorner = launched
      ? directionCorner(vx, vy, magneticFallback(launched), 0)
      : null
    const tick = () => {
      const el = buttonRef()
      const current = coords()
      if (!el || !current) {
        raf = undefined
        return
      }
      const b = bounds(el)
      const nx = stepAxis(current.x, vx, b.minX, b.maxX)
      const ny = stepAxis(current.y, vy, b.minY, b.maxY)
      vx = nx.vel
      vy = ny.vel
      const next = { x: nx.pos, y: ny.pos }
      setCoords(next)
      setHotCorner(magneticActive() ? thrownCorner : cornerAt(next, b))
      if (Math.hypot(vx, vy) > MIN_SPEED) {
        raf = requestAnimationFrame(tick)
      } else {
        raf = undefined
        setShiftMagnetic(false)
        flush()
        const corner = hotCorner()
        if (corner) pinTo(corner, el)
        else persist()
      }
    }
    raf = requestAnimationFrame(tick)
  }

  const onPointerDown = (e: PointerEvent) => {
    if (!isFloating() || e.button !== 0) return
    beginDrag(e)
  }

  // Starts a drag of the floating button from any pointer event. The docked
  // tab also calls this, with a pointermove, when it is pulled off its edge.
  const beginDrag = (e: PointerEvent) => {
    const el = buttonRef()
    const current = coords()
    if (!el || !current) return
    cancelThrow()
    cancelHold()
    showTooltip()
    snoozedCorner = null
    setHoverEdge(null)
    startPinnedCorner = pinnedCorner()
    setPinnedCorner(null)
    setHotCorner(null)
    dragging = true
    moved = false
    setShiftMagnetic(e.shiftKey)
    activePointer = e.pointerId
    el.setPointerCapture(e.pointerId)
    startX = e.clientX
    startY = e.clientY
    startPosX = current.x
    startPosY = current.y
    lastX = e.clientX
    lastY = e.clientY
    lastT = e.timeStamp
    vx = 0
    vy = 0
    e.preventDefault()
  }

  // --- docked tab: a click opens the panel, a press and drag undocks ---
  let tabPress: { x: number; y: number } | null = null

  const onTabPointerDown = (e: PointerEvent) => {
    if (!dockedEdge() || e.button !== 0) return
    tabPress = { x: e.clientX, y: e.clientY }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    e.preventDefault()
  }

  const onTabPointerMove = (e: PointerEvent) => {
    if (!tabPress) return
    const dx = e.clientX - tabPress.x
    const dy = e.clientY - tabPress.y
    if (Math.hypot(dx, dy) <= DRAG_THRESHOLD) return
    tabPress = null
    // Mounts the floating button (the tab unmounts), then centers it under
    // the pointer and hands the drag to it. Pointer capture moves with it.
    setDockedEdge(null)
    flush()
    const el = buttonRef()
    if (!el) return
    setCoords({
      x: e.clientX - el.offsetWidth / 2,
      y: e.clientY - el.offsetHeight / 2,
    })
    flush()
    beginDrag(e)
    moved = true
  }

  const onTabPointerUp = () => {
    tabPress = null
  }

  const onPointerMove = (e: PointerEvent) => {
    if (!dragging) return
    e.preventDefault()
    setShiftMagnetic(e.shiftKey)
    const el = buttonRef()
    if (!el) return
    const dx = e.clientX - startX
    const dy = e.clientY - startY
    if (Math.hypot(dx, dy) > DRAG_THRESHOLD) moved = true
    const size = layoutSize(el)
    const next = {
      x: clamp(
        startPosX + dx,
        -size.width / 2,
        viewportWidth() - size.width / 2,
      ),
      y: clamp(
        startPosY + dy,
        -size.height / 2,
        viewportHeight() - size.height / 2,
      ),
    }
    setCoords(next)
    const edge = moved ? edgeOffScreen(next, el) : null
    setHoverEdge(edge)
    // An edge preview and a hot corner would both claim the release, and only
    // the preview is on screen to say so — so past the edge, no corner.
    const corner =
      moved && !edge
        ? magneticActive()
          ? directionCorner(dx, dy, magneticFallback(el))
          : cornerAt(next, bounds(el))
        : null
    if (corner !== snoozedCorner) snoozedCorner = null
    const hot = snoozedCorner ? null : corner
    setHotCorner(hot)
    cancelHold()
    if (hot) armHoldTimer()
    // Velocity in px per ~16ms frame, so it plugs straight into stepAxis.
    const dt = e.timeStamp - lastT
    if (dt > 0) {
      vx = ((e.clientX - lastX) / dt) * 16
      vy = ((e.clientY - lastY) / dt) * 16
    }
    lastX = e.clientX
    lastY = e.clientY
    lastT = e.timeStamp
  }

  const endDrag = (e: PointerEvent, canThrow: boolean) => {
    if (!dragging) return
    dragging = false
    cancelHold()
    hideTooltip()
    snoozedCorner = null
    setHoverEdge(null)
    const el = buttonRef()
    releaseCapture()
    // If the pointer sat still before release, the last flick velocity is
    // stale — don't launch a throw the user didn't actually make.
    if (e.timeStamp - lastT > 50) {
      vx = 0
      vy = 0
    }
    // Crossing an edge wins: that is the arrow tab the preview promised, and a
    // corner cannot be hot out there. A corner in turn wins over a throw — the
    // mark promised it would stick.
    const current = coords()
    if (el && current && moved) {
      const edge = edgeOffScreen(current, el)
      if (edge) {
        hideToEdge(edge)
        return
      }
    }
    const corner = hotCorner()
    if (corner && el) {
      pinTo(corner, el)
      return
    }
    setHotCorner(null)
    if (el && current) {
      // Released dangling past the padded bounds without crossing an edge:
      // slide back onto the screen before settling or throwing.
      const b = bounds(el)
      setCoords({
        x: clamp(current.x, b.minX, b.maxX),
        y: clamp(current.y, b.minY, b.maxY),
      })
    }
    if (canThrow && moved && Math.hypot(vx, vy) > MIN_SPEED) {
      startThrow()
    } else {
      setShiftMagnetic(false)
      persist()
    }
  }

  const onPointerUp = (e: PointerEvent) => endDrag(e, true)
  // A cancelled pointer (OS gesture, context menu) just drops in place.
  const onPointerCancel = (e: PointerEvent) => endDrag(e, false)

  const onClick = () => {
    // A drag release also fires a click — swallow it so dragging never toggles.
    if (moved) {
      moved = false
      return
    }
    props.setIsOpen(!props.isOpen())
  }

  // Place the trigger at its pinned corner, or from its stored percent. With
  // no stored spot, seed the percent from the button's current (fixed)
  // position. The percent always maps into view, so a spot saved in a larger
  // window, or the off-screen spot it was docked at, never loads off-screen.
  let seededSpot: TriggerCoords | undefined
  const placeFromSettings = (
    el: HTMLElement,
    corner: TriggerCorner | null,
    stored: TriggerCoords | undefined,
  ) => {
    const b = bounds(el)
    if (corner) {
      setCoords(cornerCoords(corner, b))
      return
    }
    let spot = stored ?? seededSpot
    if (!spot) {
      const rect = el.getBoundingClientRect()
      spot = seededSpot = {
        x: toPercent(rect.left, b.minX, b.maxX),
        y: toPercent(rect.top, b.minY, b.maxY),
      }
    }
    setCoords({
      x: toPixels(spot.x, b.minX, b.maxX),
      y: toPixels(spot.y, b.minY, b.maxY),
    })
  }

  // Places the trigger on going floating, on coming back from an edge dock,
  // and when the stored spot changes. Gestures set `coords` themselves (and
  // persist the same spot), so a drag or throw in flight is left alone.
  createEffect(
    () => {
      const el = isFloating() && !dockedEdge() ? buttonRef() : undefined
      return (
        el && { el, corner: pinnedCorner(), stored: settings().triggerCoords }
      )
    },
    (place) => {
      if (place && !dragging && raf === undefined)
        placeFromSettings(place.el, place.corner, place.stored)
    },
  )

  createEffect(isFloating, (floating) => {
    if (!floating) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && cancelGesture()) event.stopPropagation()
      if (event.altKey && event.key.toLowerCase() === 'm') {
        setMagneticMode((v) => !v)
        event.stopPropagation()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  // Keep the trigger at the same relative spot when the window is resized.
  createEffect(isFloating, (floating) => {
    if (!floating) return
    const onResize = () => {
      if (dockedEdge()) return
      const el = buttonRef()
      // A drag or throw in flight owns the position; it persists when it ends.
      if (el && !dragging && raf === undefined) {
        placeFromSettings(el, pinnedCorner(), settings().triggerCoords)
      }
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  })

  onCleanup(() => {
    cancelThrow()
    cancelHold()
    hideTooltip()
  })

  // The container outlives a swap from one `customTrigger` to another, so it
  // is emptied first or the new renderer draws next to what the old one left.
  // A theme change calls the same renderer again on its own output.
  let renderedTrigger: DevtoolsStore['settings']['customTrigger']
  let renderedInto: HTMLElement | undefined
  createEffect(
    () => ({
      triggerComponent: settings().customTrigger,
      el: containerRef(),
      theme: settings().theme,
    }),
    ({ triggerComponent, el, theme }) => {
      if (!triggerComponent || !el) return
      if (el === renderedInto && triggerComponent !== renderedTrigger) {
        el.replaceChildren()
      }
      renderedTrigger = triggerComponent
      renderedInto = el
      triggerComponent(el, { theme })
    },
  )

  return (
    <Show when={!settings().triggerHidden}>
      <Show when={shownEdge()}>
        {(edge) => (
          // While docked this is the trigger: a click opens the panel and a
          // press and drag pulls the trigger off the edge. Mid-drag
          // (dockedEdge still null) it previews under the finger, so it must
          // not swallow pointer events from the captured button.
          <button
            type="button"
            data-tsd-control
            aria-label="Open TanStack Devtools (docked)"
            aria-hidden={dockedEdge() ? undefined : 'true'}
            tabindex={dockedEdge() ? undefined : -1}
            class={clsx(
              styles().triggerEdgeTab(
                edge(),
                !dockedEdge(),
                !settings().customTrigger,
              ),
              styles().mainCloseBtnAnimation(props.isOpen(), false),
            )}
            style={edgeTabStyle(edge())}
            // Read on each click: the button stays mounted when a drag docks it.
            onClick={() => {
              if (dockedEdge()) props.setIsOpen(!props.isOpen())
            }}
            onPointerDown={onTabPointerDown}
            // Native, not delegated, see `nativeListener`.
            ref={nativeListener('pointermove', onTabPointerMove)}
            onPointerUp={onTabPointerUp}
            onPointerCancel={onTabPointerUp}
          >
            <span data-tsd-edge-chevron>
              <EdgeTabChevron edge={edge()} />
            </span>
            {/* A custom trigger renders into one container only, so the
                hover reveal shows the default mark alone. */}
            <Show when={!settings().customTrigger}>
              <span data-tsd-edge-mark>
                <TanStackTriggerMark />
              </span>
            </Show>
          </button>
        )}
      </Show>
      <Show when={!docked()}>
        <Show when={isFloating() ? hotCorner() : null}>
          {(corner) => (
            <div
              aria-hidden="true"
              data-tsd-hot-corner={corner()}
              class={styles().hotCornerMark(corner())}
            />
          )}
        </Show>
        <button
          ref={[setButtonRef, nativeListener('pointermove', onPointerMove)]}
          type="button"
          data-tsd-control
          aria-label="Open TanStack Devtools"
          class={buttonStyle()}
          onClick={onClick}
          style={{
            ...(isFloating() && coords()
              ? {
                  left: `${coords()!.x}px`,
                  top: `${coords()!.y}px`,
                  right: 'auto',
                  bottom: 'auto',
                  transform: 'none',
                }
              : {}),
            // Hidden while previewing the edge tab, but never unmounted: the
            // drag's pointer capture lives on this button, so unmounting it
            // would cancel the gesture before the release can dock.
            ...(hoverEdge() ? { opacity: 0, pointerEvents: 'none' } : {}),
          }}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onMouseEnter={() => isFloating() && !dragging && scheduleTooltip()}
          onMouseLeave={hideTooltipUnlessDragging}
          onFocus={() => isFloating() && !dragging && scheduleTooltip()}
          onBlur={hideTooltipUnlessDragging}
        >
          <Show
            when={settings().customTrigger}
            fallback={<TanStackTriggerMark />}
          >
            <div ref={setContainerRef} />
          </Show>
        </button>
        <Show when={isFloating() && tooltipVisible()}>
          <div aria-hidden="true" class={styles().triggerTooltip}>
            <kbd class={styles().triggerTooltipKeys}>Alt</kbd>+
            <kbd class={styles().triggerTooltipKeys}>M</kbd> or{' '}
            <kbd class={styles().triggerTooltipKeys}>Shift</kbd> to activate
            magnetic mode
          </div>
        </Show>
      </Show>
    </Show>
  )
}
