import { clsx } from "clsx"
import type { ReactNode } from "react"
import styles from "./media-button.module.css"

export interface MediaButtonProps {
  readonly media: ReactNode
  readonly caption: ReactNode
  readonly label: string
  readonly onClick: () => void
  readonly className?: string | undefined
}

export function MediaButton({ media, caption, label, onClick, className }: MediaButtonProps) {
  return (
    <button
      type="button"
      className={clsx(styles.button, className)}
      aria-label={label}
      onClick={onClick}
    >
      <span className={styles.media}>{media}</span>
      <span className={styles.caption}>{caption}</span>
    </button>
  )
}
