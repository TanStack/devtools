import type { A11yPluginOptions } from '../types/types'

const STORAGE_KEY = 'tanstack-devtools-a11y-config'

/**
 * The settings used until the user changes them.
 */
export const DEFAULT_CONFIG: Required<A11yPluginOptions> = {
  threshold: 'serious',
  ruleSet: 'wcag21aa',
  showOverlays: true,
  persistSettings: true,
  disabledRules: [],
}

/**
 * Merges a partial config over the defaults. The result gets its own `disabledRules` array, so
 * mutating it never changes `DEFAULT_CONFIG`.
 * @param config - The settings that replace the defaults.
 * @returns The complete settings.
 */
function withDefaults(
  config: Partial<A11yPluginOptions>,
): Required<A11yPluginOptions> {
  const merged = { ...DEFAULT_CONFIG, ...config }
  return { ...merged, disabledRules: [...merged.disabledRules] }
}

/**
 * Loads the settings saved in `localStorage`. If they cannot be read, a warning is logged.
 * @returns The saved settings over the defaults, or the defaults if there are none.
 */
export function loadConfig(): Required<A11yPluginOptions> {
  if (typeof localStorage === 'undefined') {
    return withDefaults({})
  }

  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      const parsed = JSON.parse(stored) as Partial<A11yPluginOptions>
      return withDefaults(parsed)
    }
  } catch (error) {
    console.warn(
      '[A11y Config] Failed to load config from localStorage:',
      error,
    )
  }

  return withDefaults({})
}

/**
 * Saves settings to `localStorage`, keeping the saved values of those not given. If this fails, a
 * warning is logged. It does nothing without `localStorage`.
 * @param config - The settings to change.
 */
export function saveConfig(config: Partial<A11yPluginOptions>): void {
  if (typeof localStorage === 'undefined') {
    return
  }

  try {
    const current = loadConfig()
    const updated = { ...current, ...config }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch (error) {
    console.warn('[A11y Config] Failed to save config to localStorage:', error)
  }
}

/**
 * Merges options over the saved settings, and those over the defaults.
 * @param options - The settings that win over the saved ones. With `persistSettings: false`, the
 * saved settings are ignored.
 * @returns The complete settings.
 */
export function mergeConfig(
  options: A11yPluginOptions = {},
): Required<A11yPluginOptions> {
  if (options.persistSettings !== false) {
    return withDefaults({ ...loadConfig(), ...options })
  }
  return withDefaults(options)
}
