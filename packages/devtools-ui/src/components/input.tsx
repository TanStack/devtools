import clsx from 'clsx'
import { createEffect, createSignal, createUniqueId } from 'solid-js'
import { createStyles, css } from '../styles/use-styles'

interface InputProps {
  compact?: boolean
  label?: string
  type?: 'text' | 'number' | 'password' | 'email'
  value?: string
  placeholder?: string
  onChange?: (value: string) => void
  description?: string
}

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
