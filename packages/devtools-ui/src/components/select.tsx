import clsx from 'clsx'
import { createEffect, createSignal, createUniqueId } from 'solid-js'
import { createStyles, css } from '../styles/use-styles'

interface SelectOption<T extends string | number> {
  value: T
  label: string
}

interface SelectProps<T extends string | number> {
  compact?: boolean
  label?: string
  options: Array<SelectOption<T>>
  value?: NoInfer<T>
  onChange?: (value: NoInfer<T>) => void
  description?: string
}

export function Select<T extends string | number>(props: SelectProps<T>) {
  const styles = createStyles()
  let select!: HTMLSelectElement
  const [choice, setChoice] = createSignal<{ value: T }>()
  createEffect(
    () => {
      const local = choice()
      const value = props.value ?? local?.value
      const index = props.options.findIndex((option) => option.value === value)
      return { index, controlled: props.value !== undefined }
    },
    ({ index, controlled }) => {
      if (controlled || index >= 0) select.selectedIndex = index
    },
  )
  const id = createUniqueId()
  const descriptionId = `${id}-description`

  const handleChange = (e: Event) => {
    const option = props.options[(e.target as HTMLSelectElement).selectedIndex]
    if (!option) return
    setChoice({ value: option.value })
    props.onChange?.(option.value)
  }

  return (
    <div
      class={clsx(
        styles().selectContainer,
        props.compact &&
          css`
            && {
              width: auto;
              min-width: 0;
              max-width: 100%;
            }
            & select {
              padding-block: 2px;
            }
          `,
      )}
    >
      <div class={styles().selectWrapper}>
        {props.label && (
          <label for={id} class={styles().selectLabel}>
            {props.label}
          </label>
        )}
        {props.description && (
          <p id={descriptionId} class={styles().selectDescription}>
            {props.description}
          </p>
        )}
        <select
          ref={select}
          id={id}
          data-tsd-control
          aria-describedby={props.description ? descriptionId : undefined}
          class={styles().select}
          onChange={handleChange}
        >
          {/* New options are all recreated, so the browser drops its own selection */}
          {/* oxlint-disable-next-line solid/prefer-for */}
          {props.options.map((opt) => (
            <option value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>
    </div>
  )
}
