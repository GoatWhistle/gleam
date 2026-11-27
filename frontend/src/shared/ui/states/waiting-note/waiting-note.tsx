import { useElapsedSeconds } from "../../../hooks/use-elapsed-seconds"
import { useTranslation } from "../../../i18n"
import { Icon } from "../../primitives/icon/icon"
import styles from "./waiting-note.module.css"

const MINUTE_SECONDS = 60

export interface WaitingNoteProps {
  readonly label: string
  readonly since: number
  readonly hint?: string | undefined
}

export function WaitingNote({ label, since, hint }: WaitingNoteProps) {
  const { t } = useTranslation()
  const elapsed = useElapsedSeconds(since)
  const minutes = Math.floor(elapsed / MINUTE_SECONDS)
  const seconds = elapsed % MINUTE_SECONDS
  return (
    <div className={styles.note}>
      <p className={styles.thinking} role="status">
        <Icon name="loader" size="sm" className={styles.spinner} />
        {label}
      </p>
      <p className={styles.elapsed}>
        {minutes > 0
          ? t("common:elapsed.minutes", { minutes, seconds })
          : t("common:elapsed.seconds", { seconds })}
        {hint === undefined ? null : <span>{hint}</span>}
      </p>
    </div>
  )
}
