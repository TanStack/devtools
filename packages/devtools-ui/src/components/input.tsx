import clsx from 'clsx'
import { createEffect, createSignal, createUniqueId } from 'solid-js'
import { createStyles, css } from '../styles/use-styles'

/**
 * The props accepted by `Input`.
 */
interface InputProps {
  /**
   * Set this to `true` to use less padding and only as much width as needed.
   * @defaultValue false
   */
  compact?: boolean
  /**
   * The label above the field.
   */
  label?: string
  /**
   * The type of the field. `onChange` gets a string for every type, including `number`.
   * @defaultValue 'text'
   */
  type?: 'text' | 'number' | 'password' | 'email'
  /**
   * The text in the field. When it is set, the field only changes with it. When it is `undefined`,
   * the field keeps what the user types.
   */
  value?: string
  /**
   * The hint shown while the field is empty.
   */
  placeholder?: string
  /**
   * Called with the new text on every edit, not only when the field loses focus.
   */
  onChange?: (value: string) => void
  /**
   * The dimmed text between the label and the field.
   */
  description?: string
}

/**
 * Renders a text field with an optional label and description.
 * @param props - The props accepted by `Input`.
 * @returns The field in its container.
 * @example
 * ```tsx
 * import { Input } from '@tanstack/devtools-ui'
 * import { createSignal } from 'solid-js'
 *
 * function NameField() {
 *   const [name, setName] = createSignal('')
 *
 *   return <Input label="Name" value={name()} onChange={setName} />
 * }
 * ```
 */
export function Input(props: InputProps) {
  const styles = createStyles()
  let input!: HTMLInputElement
  // Recheck the DOM even when the caller normalizes an edit to the same value.
  const [edit, setEdit] = createSignal(0)
  createEffect(
    () => ({ value: props.value, edit: edit() }),
    ({ value }) => {
      if (value !== undefined && input.value !== value) input.value = value
    },
  )
  const id = createUniqueId()
  const descriptionId = `${id}-description`

  const handleChange = (e: Event) => {
    const value = (e.target as HTMLInputElement).value
    setEdit((n) => n + 1)
    props.onChange?.(value)
  }

  return (
    <div
      class={clsx(
        styles().inputContainer,
        props.compact &&
          css`
            && {
              width: auto;
              min-width: 0;
              max-width: 100%;
            }
            & input {
              padding-block: 2px;
            }
          `,
      )}
    >
      <div class={styles().inputWrapper}>
        {props.label && (
          <label for={id} class={styles().inputLabel}>
            {props.label}
          </label>
        )}
        {props.description && (
          <p id={descriptionId} class={styles().inputDescription}>
            {props.description}
          </p>
        )}
        <input
          id={id}
          data-tsd-control
          aria-describedby={props.description ? descriptionId : undefined}
          type={props.type || 'text'}
          class={styles().input}
          ref={input}
          placeholder={props.placeholder}
          onInput={handleChange}
        />
      </div>
    </div>
  )
}
