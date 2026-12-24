import clsx from 'clsx'
import { createSignal, createUniqueId } from 'solid-js'
import { createStyles, css } from '../styles/use-styles'

/**
 * The props accepted by `Checkbox`.
 */
interface CheckboxProps {
  /**
   * Set this to `true` to use less padding and only as much width as needed.
   * @defaultValue false
   */
  compact?: boolean
  /**
   * The text next to the box. Clicking it toggles the checkbox.
   */
  label?: string
  /**
   * Whether the box is checked. When it is set, the box only changes with it. When it is
   * `undefined`, the checkbox keeps its own state and starts unchecked.
   */
  checked?: boolean
  /**
   * Called with the new state when the user toggles the checkbox.
   */
  onChange?: (checked: boolean) => void
  /**
   * The dimmed text below the label.
   */
  description?: string
}

/**
 * Renders a checkbox with an optional label and description.
 * @param props - The props accepted by `Checkbox`.
 * @returns The checkbox in its container.
 * @example
 * ```tsx
 * import { Checkbox } from '@tanstack/devtools-ui'
 * import { createSignal } from 'solid-js'
 *
 * function UpdateSettings() {
 *   const [paused, setPaused] = createSignal(false)
 *
 *   return <Checkbox label="Pause updates" checked={paused()} onChange={setPaused} />
 * }
 * ```
 */
export function Checkbox(props: CheckboxProps) {
  const styles = createStyles()
  const [isChecked, setIsChecked] = createSignal(() => props.checked || false)
  const descriptionId = `${createUniqueId()}-description`

  const handleChange = (e: Event) => {
    const input = e.currentTarget as HTMLInputElement
    const checked = input.checked
    if (props.checked === undefined) setIsChecked(checked)
    props.onChange?.(checked)
    // A rejected change keeps the same prop, so Solid has no update to apply.
    if (props.checked !== undefined) input.checked = props.checked
  }

  return (
    <div
      class={clsx(
        styles().checkboxContainer,
        props.compact &&
          css`
            && {
              width: auto;
              min-width: 0;
              max-width: 100%;
            }
            & label {
              padding-block: 2px;
            }
          `,
      )}
    >
      <label class={styles().checkboxWrapper}>
        <input
          data-tsd-control
          data-tsd-selected={
            (props.checked ?? isChecked()) ? 'true' : undefined
          }
          aria-describedby={props.description ? descriptionId : undefined}
          type="checkbox"
          checked={props.checked ?? isChecked()}
          class={styles().checkbox}
          onInput={handleChange}
        />
        <div class={styles().checkboxLabelContainer}>
          {props.label && (
            <span class={styles().checkboxLabel}>{props.label}</span>
          )}
          {props.description && (
            <span id={descriptionId} class={styles().checkboxDescription}>
              {props.description}
            </span>
          )}
        </div>
      </label>
    </div>
  )
}
