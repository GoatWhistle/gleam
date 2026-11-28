import { DataText } from "@/shared/ui"
import styles from "./fault-code.module.css"

interface FaultCodeProps {
  readonly code: string | null
  readonly title: string | null
  readonly tagged?: boolean
  readonly flow?: "wrap" | "inline"
}

export function FaultCode({ code, title, tagged = true, flow = "wrap" }: FaultCodeProps) {
  if (code === null && title === null) return null
  return (
    <span className={styles.fault} data-flow={flow}>
      {code === null ? null : <code className={styles.code}>{code}</code>}
      {title === null ? null : <DataText tagged={tagged}>{title}</DataText>}
    </span>
  )
}
