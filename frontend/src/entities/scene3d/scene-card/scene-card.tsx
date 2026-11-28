import { clsx } from "clsx"
import type { ReactNode } from "react"
import styles from "./scene-card.module.css"

interface SceneCardProps {
  readonly header: ReactNode
  readonly footer?: ReactNode
  readonly className?: string | undefined
  readonly children?: ReactNode
}

export function SceneCard({ header, footer, className, children }: SceneCardProps) {
  return (
    <figure className={clsx(styles.card, className)}>
      {header === null ? null : <div className={styles.header}>{header}</div>}
      {children}
      {footer}
    </figure>
  )
}
