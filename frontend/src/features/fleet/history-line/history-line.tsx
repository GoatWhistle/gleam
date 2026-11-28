import type { ReactNode } from "react"
import styles from "./history-line.module.css"

interface HistoryLineProps {
  readonly children: ReactNode
}

export function HistoryLine({ children }: HistoryLineProps) {
  return <li className={styles.line}>{children}</li>
}
