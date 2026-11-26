import { clsx } from "clsx"
import { type ReactNode, useId } from "react"
import styles from "./radio-cards.module.css"

export interface RadioCardOption<T extends string> {
  readonly value: T
  readonly content: ReactNode
}

export type RadioCardsLayout = "scroll" | "grid"

const LAYOUT_CLASS: Readonly<Record<RadioCardsLayout, string | undefined>> = {
  scroll: undefined,
  grid: styles.grid,
}

export interface RadioCardsProps<T extends string> {
  readonly label: string
  readonly options: readonly RadioCardOption<T>[]
  readonly value: T
  readonly onChange: (value: T) => void
  readonly layout?: RadioCardsLayout
  readonly className?: string | undefined
}

export function RadioCards<T extends string>({
  label,
  options,
  value,
  onChange,
  layout = "scroll",
  className,
}: RadioCardsProps<T>) {
  const name = useId()
  return (
    <fieldset className={clsx(styles.cards, LAYOUT_CLASS[layout], className)}>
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
