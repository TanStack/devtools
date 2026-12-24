import { keyboardModifiers } from '../context/devtools-store'
import { getAllPermutations } from './sanitize'
import type { KeyboardKey, ModifierKey } from '../context/devtools-store'

/**
 * Expands `CtrlOrMeta` into separate `Control` and `Meta` variants.
 * @param keys - The configured hotkey.
 * @returns Both variants, or only the given hotkey if it does not use `CtrlOrMeta`.
 */
export const normalizeHotkey = (
  keys: Array<KeyboardKey>,
): Array<Array<KeyboardKey>> => {
  // no normalization needed if CtrlOrMeta not used
  if (!keys.includes('CtrlOrMeta')) {
    return [keys]
  }

  return [
    keys.map((key) => (key === 'CtrlOrMeta' ? 'Control' : key)),
    keys.map((key) => (key === 'CtrlOrMeta' ? 'Meta' : key)),
  ]
}

/**
 * Generates every order in which the modifiers of a hotkey can be pressed, for both variants of
 * `CtrlOrMeta`. The other keys always come last, in the configured order.
 * @param hotkey - The configured hotkey.
 * @returns One array of keys per combination.
 */
export const getHotkeyPermutations = (
  hotkey: Array<KeyboardKey>,
): Array<Array<KeyboardKey>> => {
  const normalizedHotkeys = normalizeHotkey(hotkey)

  return normalizedHotkeys.flatMap((normalizedHotkey) => {
    const modifiers = normalizedHotkey.filter((key) =>
      keyboardModifiers.includes(key as any),
    ) as Array<ModifierKey>

    const nonModifiers = normalizedHotkey.filter(
      (key) => !keyboardModifiers.includes(key as any),
    )

    // handle case with no modifiers (just non-modifier keys)
    if (modifiers.length === 0) {
      return [nonModifiers]
    }

    const allModifierCombinations = getAllPermutations(modifiers)
    return allModifierCombinations.map((combo) => [...combo, ...nonModifiers])
  })
}

/**
 * Checks whether the pressed keys are exactly those of a hotkey, in any order and ignoring case.
 * @param keys - The keys that are held down.
 * @param hotkey - The configured hotkey.
 * @returns `true` if every key of the hotkey is pressed and no other key is.
 */
export const isHotkeyCombinationPressed = (
  keys: Array<string>,
  hotkey: Array<KeyboardKey>,
): boolean => {
  const permutations = getHotkeyPermutations(hotkey)
  const pressedKeys = keys.map((key) => key.toUpperCase())

  return permutations.some(
    (combo) =>
      // every key in the combo must be pressed
      combo.every((key) => pressedKeys.includes(String(key).toUpperCase())) &&
      // and no extra keys beyond the combo
      pressedKeys.every((key) =>
        combo.map((k) => String(k).toUpperCase()).includes(key),
      ),
  )
}
