import { clsx } from "clsx"
import type { ReactNode } from "react"
import styles from "./scene-card.module.css"

interface SceneCardProps {
  readonly header: ReactNode
  readonly label: string
  readonly footer?: ReactNode
  readonly className?: string | undefined
  readonly children?: ReactNode
}

export function SceneCard({ header, label, footer, className, children }: SceneCardProps) {
  return (
    <figure className={clsx(styles.card, className)}>
      <div className={styles.header}>{header}</div>
      {children === undefined ? null : (
        <div className={styles.stage} role="img" aria-label={label}>
          {children}
        </div>
      )}
      {footer}
    </figure>
  )
}
