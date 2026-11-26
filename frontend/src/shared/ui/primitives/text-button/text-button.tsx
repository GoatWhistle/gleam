import type { ReactNode } from "react"
import styles from "./text-button.module.css"

export interface TextButtonProps {
  readonly onClick: () => void
  readonly title?: string | undefined
  readonly children: ReactNode
}

export function TextButton({ onClick, title, children }: TextButtonProps) {
  return (
    <button type="button" className={styles.link} onClick={onClick} title={title}>
      {children}
    </button>
  )
}
