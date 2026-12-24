import { Button, Input } from '@tanstack/devtools-ui'
import { Show } from 'solid-js'
import { createStyles } from '../styles/use-styles'
import { uppercaseFirstLetter } from '../utils/sanitize'
import type { KeyboardKey } from '../context/devtools-store'

interface HotkeyConfigProps {
  title: string
  description: string
  hotkey: Array<KeyboardKey>
  modifiers: Array<KeyboardKey>
  onHotkeyChange: (hotkey: Array<KeyboardKey>) => void
}

const MODIFIER_DISPLAY_NAMES: Record<KeyboardKey, string> = {
  Shift: 'Shift',
  Alt: 'Alt',
  Meta: 'Meta',
  Control: 'Control',
  CtrlOrMeta: 'Ctrl Or Meta',
}

/**
 * Edits one keyboard shortcut, with a toggle per modifier and a text field for the other keys. The
 * text is split into single characters, so named keys such as `Enter` cannot be typed.
 * @param props - The current shortcut, the modifiers to offer, and the callback that receives each
 * change.
 * @returns The toggles, the text field and a preview of the resulting shortcut.
 */
export const HotkeyConfig = (props: HotkeyConfigProps) => {
  const styles = createStyles()

  const toggleModifier = (modifier: KeyboardKey) => {
    if (props.hotkey.includes(modifier)) {
      props.onHotkeyChange(props.hotkey.filter((key) => key !== modifier))
    } else {
      const existingModifiers = props.hotkey.filter((key) =>
        props.modifiers.includes(key as any),
      )
      const otherKeys = props.hotkey.filter(
        (key) => !props.modifiers.includes(key as any),
      )
      props.onHotkeyChange([...existingModifiers, modifier, ...otherKeys])
    }
  }

  const getNonModifierValue = () => {
    return props.hotkey
      .filter((key) => !props.modifiers.includes(key as any))
      .join('+')
  }

  const handleKeyInput = (input: string) => {
    const makeModifierArray = (key: string) => {
      if (key.length === 1) return [uppercaseFirstLetter(key)]
      const modifiersArray: Array<string> = []
      for (const character of key) {
        const newLetter = uppercaseFirstLetter(character)
        if (!modifiersArray.includes(newLetter)) modifiersArray.push(newLetter)
      }
      return modifiersArray
    }

    const hotkeyModifiers = props.hotkey.filter((key) =>
      props.modifiers.includes(key as any),
    )
    const newKeys = input
      .split('+')
      .flatMap((key) => makeModifierArray(key))
      .filter(Boolean)
    props.onHotkeyChange([...hotkeyModifiers, ...newKeys])
  }

  const getDisplayHotkey = () => {
    return props.hotkey.join(' + ')
  }

  return (
    <div class={styles().settingsGroup}>
      {/* `title` names the shortcut, `description` explains it — before, the
          description was rendered as the heading and `title` went unused. */}
      <h4 class={styles().hotkeyTitle}>{props.title}</h4>
      <p class={styles().hotkeyDescription}>{props.description}</p>
      <div class={styles().settingsModifiers}>
        <Show keyed when={props.hotkey}>
          {props.modifiers.map((modifier) => {
            const enabled = props.hotkey.includes(modifier)
            return (
              <Button
                variant="secondary"
                aria-pressed={enabled ? 'true' : 'false'}
                onClick={() => toggleModifier(modifier)}
                outline={!enabled}
              >
                {MODIFIER_DISPLAY_NAMES[modifier] || modifier}
              </Button>
            )
          })}
        </Show>
      </div>
      <Input
        label="Key"
        description="Use '+' to combine keys (e.g., 'a+b' or 'd'). This will be used with the enabled modifiers from above"
        placeholder="a"
        value={getNonModifierValue()}
        onChange={handleKeyInput}
      />
      <p class={styles().hotkeyResult}>
        Final shortcut is{' '}
        <kbd class={styles().hotkeyResultKeys}>{getDisplayHotkey()}</kbd>
      </p>
    </div>
  )
}
