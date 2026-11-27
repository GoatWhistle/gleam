import { clsx } from "clsx"
import type { ReactNode } from "react"
import styles from "./scene-card.module.css"

interface SceneCardProps {
  readonly header: ReactNode
  readonly label: string
  readonly footer?: ReactNode
  readonly tall?: boolean
  readonly className?: string | undefined
  readonly children: ReactNode
}

export function SceneCard({
  header,
  label,
  footer,
  tall = false,
  className,
  children,
}: SceneCardProps) {
  return (
    <figure className={clsx(styles.card, className)}>
      <div className={styles.header}>{header}</div>
      <div className={styles.stage} data-tall={tall || undefined} role="img" aria-label={label}>
        {children}
      </div>
      {footer}
    </figure>
  )
}
