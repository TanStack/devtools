import type { A11yPluginOptions } from '../types/types'

const STORAGE_KEY = 'tanstack-devtools-a11y-config'

/**
 * Default plugin configuration
 */
export const DEFAULT_CONFIG: Required<A11yPluginOptions> = {
  threshold: 'serious',
  ruleSet: 'wcag21aa',
  showOverlays: true,
  persistSettings: true,
  disabledRules: [],
}

/**
 * Merge a partial config over the defaults. The result gets its own
 * `disabledRules` array, so mutating it never changes `DEFAULT_CONFIG`.
 */
function withDefaults(
  config: Partial<A11yPluginOptions>,
): Required<A11yPluginOptions> {
  const merged = { ...DEFAULT_CONFIG, ...config }
  return { ...merged, disabledRules: [...merged.disabledRules] }
}

/**
 * Load configuration from localStorage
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
 * Save configuration to localStorage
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
 * Merge user options with defaults
 */
export function mergeConfig(
  options: A11yPluginOptions = {},
): Required<A11yPluginOptions> {
  if (options.persistSettings !== false) {
    return withDefaults({ ...loadConfig(), ...options })
  }
  return withDefaults(options)
}
