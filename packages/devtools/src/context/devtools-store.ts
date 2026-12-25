import type { TabName } from '../tabs'
import type { LayoutNode } from '../utils/layout-tree'
import type { TanStackDevtoolsPlugin } from './devtools-context'

// The same type as in `@tanstack/devtools-ui`. It is written here so the
// public types of this package do not import devtools-ui, which is bundled.
/**
 * The color theme of the devtools, also passed to each plugin.
 */
export type TanStackDevtoolsTheme = 'light' | 'dark'

/**
 * The modifier keys a hotkey can use. `CtrlOrMeta` matches both `Control` and `Meta`.
 */
type ModifierKey = 'Alt' | 'Control' | 'Meta' | 'Shift' | 'CtrlOrMeta'
/**
 * A key of a hotkey: a modifier, or any other key by its `KeyboardEvent.key` name.
 */
type KeyboardKey = ModifierKey | (string & {})
export type { ModifierKey, KeyboardKey }
export const keyboardModifiers: Array<ModifierKey> = [
  'Alt',
  'Control',
  'Meta',
  'Shift',
  'CtrlOrMeta',
]

/**
 * The places on screen the trigger can be anchored to.
 */
type TriggerPosition =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'middle-left'
  | 'middle-right'

/**
 * Whether the trigger stays at its `position` or can be dragged.
 */
type TriggerMode = 'fixed' | 'floating'
/**
 * A position of the trigger. It is saved in percent, and in pixels while the trigger is on screen.
 */
type TriggerCoords = { x: number; y: number }
/**
 * The corners the floating trigger can be pinned to.
 */
type TriggerCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
/**
 * The screen edges the floating trigger can be docked to.
 */
type TriggerEdge = 'top' | 'bottom' | 'left' | 'right'
export type {
  TriggerPosition,
  TriggerMode,
  TriggerCoords,
  TriggerCorner,
  TriggerEdge,
}

type TriggerProps = {
  theme: TanStackDevtoolsTheme
}

/**
 * The reactive state of the devtools. `settings` and `state` are saved in local storage under
 * separate keys, `plugins` is not saved.
 */
export type DevtoolsStore = {
  /**
   * The options of the devtools, from the config and the settings panel. Functions are not saved in
   * local storage.
   */
  settings: {
    /**
     * Set this to `true` to open the devtools on every load. Otherwise they open only if they were
     * open before.
     * @defaultValue false
     */
    defaultOpen: boolean
    /**
     * Set this to `true` to make the trigger invisible until the user hovers over it.
     * @defaultValue false
     */
    hideUntilHover: boolean
    /**
     * The position of the trigger when `triggerMode` is `'fixed'`. In `'floating'` mode, it is
     * where the trigger starts until the user moves it.
     * @defaultValue 'bottom-right'
     */
    position: TriggerPosition

    /**
     * How the trigger is placed on screen.
     *
     * - `'fixed'`: anchored to one of the `position` corners or edges.
     * - `'floating'`: freely draggable, with the position saved in local storage.
     * @defaultValue 'floating'
     */
    triggerMode: TriggerMode
    /**
     * The saved spot of the floating trigger, as a percent (0-100) of the free space from the left
     * and top edges. `{ x: 100, y: 100 }` is the bottom-right corner. Only used when `triggerMode`
     * is `'floating'`.
     */
    triggerCoords?: TriggerCoords
    /**
     * The corner the floating trigger is pinned to, if any. A pinned trigger is placed at its
     * corner on load and on resize, instead of at `triggerCoords`.
     */
    triggerCorner?: TriggerCorner
    /**
     * The screen edge the floating trigger was dragged off of to hide it. While set, the trigger is
     * a slim tab docked to that edge. Clicking the tab opens the panel, and dragging it pulls the
     * trigger back out.
     */
    triggerEdge?: TriggerEdge

    /**
     * The edge of the viewport the panel is attached to.
     * @defaultValue 'bottom'
     */
    panelLocation: 'top' | 'bottom'
    /**
     * The keys that open and close the devtools when pressed together. Ignored while an editable
     * element has focus.
     * @defaultValue ['Control', '~']
     */
    openHotkey: Array<KeyboardKey>
    /**
     * The keys to hold for the source inspector. While exactly these are held, it highlights the
     * hovered element if that has a `data-tsd-source` attribute, and a click performs
     * `sourceAction` on it.
     * @defaultValue ['Shift', 'Alt', 'CtrlOrMeta']
     */
    inspectHotkey: Array<KeyboardKey>
    /**
     * Set this to `true` to show the trigger and the panel only when the query string of the page
     * contains `urlFlag`.
     * @defaultValue false
     */
    requireUrlFlag: boolean
    /**
     * The text to look for in the query string when `requireUrlFlag` is `true`.
     * @defaultValue 'tanstack-devtools'
     */
    urlFlag: string
    /**
     * Set this to `true` to not render the devtools in a browser driven by automation (Playwright,
     * Cypress, Selenium), detected by `navigator.webdriver`. This keeps the devtools out of
     * end-to-end test selectors.
     * @defaultValue false
     */
    hideInAutomation: boolean
    /**
     * Set this to `true` to move the open panel on top of a modal dialog of the app
     * (`dialog.showModal()`), which otherwise makes the devtools inert. While the panel is on top,
     * the app dialog is inert. Open the panel with the open hotkey, because the trigger is inert
     * while the dialog is open.
     * @defaultValue false
     */
    openAsModal: boolean
    /**
     * The color theme of the devtools. If omitted, it is `'dark'` when the system prefers a dark
     * color scheme, and `'light'` otherwise.
     */
    theme: TanStackDevtoolsTheme

    /**
     * What a click on an element does in the source inspector.
     *
     * - `'ide-warp'`: request the URL that opens the file in the editor, see `openSourceUrl`.
     * - `'copy-path'`: copy the `data-tsd-source` value of the element to the clipboard.
     * @defaultValue 'ide-warp'
     */
    sourceAction: 'ide-warp' | 'copy-path'
    /**
     * Builds the URL that `sourceAction: 'ide-warp'` requests, from the clicked element's
     * `data-tsd-source` value. Return an absolute URL or a path; a path is resolved against the
     * current origin.
     *
     * Only needed off Vite. The default targets `__tsd/open-source`, which
     * `@tanstack/devtools-vite` serves. A host that injects `data-tsd-source` some other way (an
     * SWC plugin under Next.js, say) has its own endpoint and usually its own parameter shape, so
     * replacing the whole URL is what makes the feature reachable there at all.
     *
     * A function rather than a string on purpose: settings are saved in local storage and take
     * priority over this config on the next load, so a string would keep serving whatever the app
     * was configured with the first time it ran. `JSON.stringify` drops functions, which keeps this
     * key out of storage the same way `customTrigger` stays out.
     * @example
     * ```ts
     * openSourceUrl: (source) => `/api/open-editor?at=${encodeURIComponent(source)}`
     * ```
     */
    openSourceUrl?: (source: string) => string | URL
    /**
     * Set this to `true` to not render the trigger at all. The open hotkey still works.
     * @defaultValue false
     */
    triggerHidden?: boolean
    /**
     * Renders the content of the trigger in place of the default mark. It receives an element
     * inside the trigger button, so a click still opens the devtools, and is called again when the
     * theme changes.
     */
    customTrigger?: (el: HTMLElement, props: TriggerProps) => void
  }
  /**
   * What the user has open and how it is arranged, saved in local storage so that a reload brings
   * it back.
   */
  state: {
    /**
     * The destination shown in the panel. The marketplace is not one of them; it is shown on top of
     * `'plugins'` and is not saved.
     */
    activeTab: TabName
    /**
     * The height of the panel in pixels. The panel is limited to 90% of the viewport height, even
     * if this is larger.
     * @defaultValue 400
     */
    height: number
    /**
     * How the open plugins are arranged: a tree of splits and tab groups. This is the only record
     * of which plugins are open. `activePlugins` is derived from it by `createPlugins`, so the two
     * can never disagree.
     *
     * `null` means nothing is open.
     */
    layout: LayoutNode | null
    /**
     * Whether the panel was open after it was last toggled, so that a reload opens it again.
     * @defaultValue false
     */
    persistOpen: boolean
    /**
     * Whether the secondary strip (plugin and SEO tabs) is folded behind the header. Kept in state
     * so a reload does not steal that height back.
     * @defaultValue false
     */
    subheaderCollapsed: boolean
  }
  /**
   * The plugins the devtools were given, each with an `id` filled in.
   */
  plugins?: Array<TanStackDevtoolsPlugin>
}

/**
 * Settings that follow the config after mount. They are functions, which
 * `JSON.stringify` drops, so local storage never holds a value that should win
 * over them.
 */
export const LIVE_CONFIG_KEYS = ['customTrigger', 'openSourceUrl'] as const
/**
 * The settings listed in {@link LIVE_CONFIG_KEYS}. A key set to `undefined` clears the setting.
 */
export type LiveConfig = Partial<
  Pick<DevtoolsStore['settings'], (typeof LIVE_CONFIG_KEYS)[number]>
>

/**
 * The defaults, used where neither the config nor local storage has a value.
 */
export const initialState: DevtoolsStore = {
  // List every settings key, even optional ones as `undefined`: stored settings
  // keep only the keys found here.
  settings: {
    defaultOpen: false,
    hideUntilHover: false,
    position: 'bottom-right',
    triggerMode: 'floating',
    triggerCoords: undefined,
    triggerCorner: undefined,
    triggerEdge: undefined,
    panelLocation: 'bottom',
    openHotkey: ['Control', '~'],
    inspectHotkey: ['Shift', 'Alt', 'CtrlOrMeta'],
    requireUrlFlag: false,
    urlFlag: 'tanstack-devtools',
    hideInAutomation: false,
    openAsModal: false,
    theme:
      typeof window !== 'undefined' &&
      typeof window.matchMedia !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light',
    sourceAction: 'ide-warp',
    openSourceUrl: undefined,
    triggerHidden: false,
    customTrigger: undefined,
  },
  state: {
    activeTab: 'plugins',
    height: 400,
    layout: null,
    persistOpen: false,
    subheaderCollapsed: false,
  },
}
