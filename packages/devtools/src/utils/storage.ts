/**
 * Reads an entry of local storage. Unlike {@link setStorageItem}, it does not catch the error a
 * browser throws when storage is blocked.
 * @param key - The name of the entry.
 * @returns The stored string, or `null` if there is none.
 */
export const getStorageItem = (key: string) => {
  return localStorage.getItem(key)
}
/**
 * Writes an entry of local storage. Errors, such as a full or blocked storage, are ignored, so the
 * value may not be saved.
 * @param key - The name of the entry.
 * @param value - The string to store.
 */
export const setStorageItem = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch (_e) {
    return
  }
}

export const TANSTACK_DEVTOOLS = 'tanstack_devtools'
export const TANSTACK_DEVTOOLS_STATE = 'tanstack_devtools_state'
export const TANSTACK_DEVTOOLS_SETTINGS = 'tanstack_devtools_settings'
