import { clsx } from "clsx"
import type { ReactNode } from "react"
import styles from "./checkbox.module.css"

export interface CheckboxProps {
  readonly checked: boolean
  readonly onChange: (checked: boolean) => void
  readonly disabled?: boolean
  readonly className?: string | undefined
  readonly children: ReactNode
}

export function Checkbox({
  checked,
  onChange,
  disabled = false,
  className,
  children,
}: CheckboxProps) {
  return (
    <label className={clsx(styles.checkbox, className)} data-disabled={disabled || undefined}>
      <input
        className={styles.input}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className={styles.box} aria-hidden="true">
        <svg viewBox="0 0 16 16" className={styles.mark} focusable="false" aria-hidden="true">
          <path className={styles.tick} d="M3.5 8.5 6.5 11.5 12.5 4.5" pathLength={1} />
        </svg>
      </span>
      <span className={styles.label}>{children}</span>
    </label>
  )
}
