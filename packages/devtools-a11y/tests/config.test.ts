import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_CONFIG,
  loadConfig,
  mergeConfig,
  saveConfig,
} from '../src/core/utils/config.utils'

describe('config', () => {
  // Mock localStorage
  const localStorageMock = (() => {
    let store: Record<string, string> = {}
    return {
      getItem: vi.fn<Storage['getItem']>((key: string) => store[key] || null),
      setItem: vi.fn<Storage['setItem']>((key: string, value: string) => {
        store[key] = value
      }),
      removeItem: vi.fn<Storage['removeItem']>((key: string) => {
        delete store[key]
      }),
      clear: vi.fn<Storage['clear']>(() => {
        store = {}
      }),
    }
  })()

  beforeEach(() => {
    vi.stubGlobal('localStorage', localStorageMock)
    localStorageMock.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('DEFAULT_CONFIG', () => {
    it('should have expected default values', () => {
      expect(DEFAULT_CONFIG.threshold).toBe('serious')
      expect(DEFAULT_CONFIG.ruleSet).toBe('wcag21aa')
      expect(DEFAULT_CONFIG.showOverlays).toBe(true)
      expect(DEFAULT_CONFIG.persistSettings).toBe(true)
    })
  })

  describe('loadConfig', () => {
    it('should return DEFAULT_CONFIG when localStorage is empty', () => {
      const config = loadConfig()
      expect(config).toStrictEqual(DEFAULT_CONFIG)
    })

    it('should merge stored config with defaults', () => {
      localStorageMock.setItem(
        'tanstack-devtools-a11y-config',
        JSON.stringify({ ruleSet: 'wcag22aa', showOverlays: false }),
      )

      const config = loadConfig()
      expect(config.ruleSet).toBe('wcag22aa')
      expect(config.showOverlays).toBe(false)
      expect(config.threshold).toBe('serious') // default preserved
    })

    it('should return DEFAULT_CONFIG when stored JSON is invalid', () => {
      localStorageMock.setItem(
        'tanstack-devtools-a11y-config',
        'invalid json{{{',
      )
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      const config = loadConfig()
      expect(config).toStrictEqual(DEFAULT_CONFIG)
      expect(warnSpy).toHaveBeenCalledWith(
        '[A11y Config] Failed to load config from localStorage:',
        expect.any(SyntaxError),
      )
    })
  })

  describe('saveConfig', () => {
    it('should save config to localStorage', () => {
      saveConfig({ ruleSet: 'section508' })

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'tanstack-devtools-a11y-config',
        expect.any(String),
      )
      const stored = JSON.parse(
        localStorageMock.getItem('tanstack-devtools-a11y-config') || '{}',
      )
      expect(stored.ruleSet).toBe('section508')
    })

    it('should merge with existing config', () => {
      localStorageMock.setItem(
        'tanstack-devtools-a11y-config',
        JSON.stringify({ showOverlays: false }),
      )

      saveConfig({ ruleSet: 'wcag22aa' })

      const stored = JSON.parse(
        localStorageMock.getItem('tanstack-devtools-a11y-config') || '{}',
      )
      expect(stored.ruleSet).toBe('wcag22aa')
      expect(stored.showOverlays).toBe(false)
    })
  })

  describe('mergeConfig', () => {
    it('should merge user options with saved config when persistSettings is true', () => {
      localStorageMock.setItem(
        'tanstack-devtools-a11y-config',
        JSON.stringify({ showOverlays: false }),
      )

      const config = mergeConfig({ ruleSet: 'wcag22aa' })
      expect(config.ruleSet).toBe('wcag22aa')
      expect(config.showOverlays).toBe(false)
    })

    it('should ignore saved config when persistSettings is false', () => {
      localStorageMock.setItem(
        'tanstack-devtools-a11y-config',
        JSON.stringify({ showOverlays: false }),
      )

      const config = mergeConfig({ persistSettings: false })
      expect(config.showOverlays).toBe(true) // default, not saved
    })

    it('should return defaults when no options provided', () => {
      const config = mergeConfig()
      expect(config).toStrictEqual(DEFAULT_CONFIG)
    })

    it("should not share 'disabledRules' with DEFAULT_CONFIG", () => {
      mergeConfig().disabledRules.push('color-contrast')
      mergeConfig({ persistSettings: false }).disabledRules.push('image-alt')
      loadConfig().disabledRules.push('label')

      expect(DEFAULT_CONFIG.disabledRules).toStrictEqual([])
      expect(mergeConfig().disabledRules).toStrictEqual([])
    })
  })
})
