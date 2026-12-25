import clsx from 'clsx'
import { createEffect, createSignal, createUniqueId } from 'solid-js'
import { createStyles, css } from '../styles/use-styles'

/**
 * A choice in the list of a `Select`.
 */
interface SelectOption<T extends string | number> {
  /**
   * The value passed to `onChange`. Numbers stay numbers.
   */
  value: T
  /**
   * The text shown for the option.
   */
  label: string
}

/**
 * The props accepted by `Select`.
 */
interface SelectProps<T extends string | number> {
  /**
   * Set this to `true` to use less padding and only as much width as needed.
   * @defaultValue false
   */
  compact?: boolean
  /**
   * The label above the select.
   */
  label?: string
  /**
   * The options, in the order they are listed.
   */
  options: Array<SelectOption<T>>
  /**
   * The value of the selected option. When it is set, the selection only changes with it, and
   * nothing is selected if no option has this value. When it is `undefined`, the select keeps its
   * own state.
   */
  value?: NoInfer<T>
  /**
   * Called with the value of the option that the user picks.
   */
  onChange?: (value: NoInfer<T>) => void
  /**
   * The dimmed text between the label and the select.
   */
  description?: string
}

/**
 * Renders a dropdown with an optional label and description.
 * @param props - The props accepted by `Select`.
 * @returns The select in its container.
 * @example
 * ```tsx
 * import { Select } from '@tanstack/devtools-ui'
 * import { createSignal } from 'solid-js'
 *
 * function PositionSetting() {
 *   const [position, setPosition] = createSignal<'left' | 'right'>('left')
 *
 *   return (
 *     <Select
 *       label="Position"
 *       value={position()}
 *       options={[
 *         { value: 'left', label: 'Left' },
 *         { value: 'right', label: 'Right' },
 *       ]}
 *       onChange={setPosition}
 *     />
 *   )
 * }
 * ```
 */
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
