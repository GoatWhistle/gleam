import { useEffect, useState } from "react"
import { useTranslation } from "@/shared/i18n"
import { motionMs } from "@/shared/motion"
import { Icon } from "@/shared/ui"
import { MessageShell } from "../message-shell/message-shell"
import styles from "./pending-reply.module.css"

const SECOND_MS = 1000
const MINUTE_SECONDS = 60

interface PendingReplyProps {
  readonly label: string
  readonly since: number
  readonly hint?: string | undefined
}

function useElapsedSeconds(since: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const tick = motionMs("--delay-clock")
    if (tick <= 0) return
    const timer = window.setInterval(() => setNow(Date.now()), tick)
    return () => window.clearInterval(timer)
  }, [])
  return Math.max(0, Math.floor((now - since) / SECOND_MS))
}

export function PendingReply({ label, since, hint }: PendingReplyProps) {
  const { t } = useTranslation()
  const elapsed = useElapsedSeconds(since)
  const minutes = Math.floor(elapsed / MINUTE_SECONDS)
  const seconds = elapsed % MINUTE_SECONDS
  return (
    <MessageShell author="gleam">
      <p className={styles.thinking} role="status">
        <Icon name="loader" size="sm" className={styles.spinner} />
        {label}
      </p>
      <p className={styles.elapsed}>
        {minutes > 0
          ? t("workspace:pending.minutes", { minutes, seconds })
          : t("workspace:pending.seconds", { seconds })}
        {hint === undefined ? null : <span>{hint}</span>}
      </p>
    </MessageShell>
  )
}
