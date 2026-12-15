import clsx from 'clsx'
import { createSignal, createUniqueId } from 'solid-js'
import { createStyles, css } from '../styles/use-styles'

interface CheckboxProps {
  compact?: boolean
  label?: string
  checked?: boolean
  onChange?: (checked: boolean) => void
  description?: string
}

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
