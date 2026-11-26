import { clsx } from "clsx"
import { type ReactNode, useId } from "react"
import styles from "./radio-cards.module.css"

export interface RadioCardOption<T extends string> {
  readonly value: T
  readonly content: ReactNode
}

export interface RadioCardsProps<T extends string> {
  readonly label: string
  readonly options: readonly RadioCardOption<T>[]
  readonly value: T
  readonly onChange: (value: T) => void
  readonly className?: string | undefined
}

export function RadioCards<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: RadioCardsProps<T>) {
  const name = useId()
  return (
    <fieldset className={clsx(styles.cards, className)}>
      <legend className="visually-hidden">{label}</legend>
      {options.map((option) => (
        <label key={option.value} className={styles.card} data-checked={option.value === value}>
          <input
            className={styles.input}
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          {option.content}
        </label>
      ))}
    </fieldset>
  )
}
