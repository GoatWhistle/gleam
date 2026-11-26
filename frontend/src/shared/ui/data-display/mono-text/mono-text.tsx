import type { ReactNode } from "react"
import styles from "./mono-text.module.css"

export interface MonoTextProps {
  readonly children?: ReactNode
}

export function MonoText({ children }: MonoTextProps) {
  return <span className={styles.mono}>{children}</span>
}
