import type { ReactNode } from "react"
import { rowStyle } from "../status-bar"
import styles from "./share-row.module.css"

interface ShareRowProps {
  readonly label: ReactNode
  readonly value: ReactNode
  readonly index: number
  readonly share: number
  readonly children: ReactNode
}

export function ShareRow({ label, value, index, share, children }: ShareRowProps) {
  return (
    <li className={styles.row} style={rowStyle(index, share)}>
      <span className={styles.label}>{label}</span>
      <span className={styles.value}>{value}</span>
      <span className={styles.track} aria-hidden="true">
        {children}
      </span>
    </li>
  )
}
