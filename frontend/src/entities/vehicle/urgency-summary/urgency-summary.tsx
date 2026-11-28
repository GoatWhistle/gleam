import { useTranslation } from "@/shared/i18n"
import { StatusBadge } from "@/shared/ui"
import {
  orderedReasons,
  URGENCY_ICON,
  URGENCY_MEANING,
  URGENCY_TONE,
  type Urgency,
  urgencyReasonText,
} from "../ticket-terms"
import styles from "./urgency-summary.module.css"

interface UrgencyBasisProps {
  readonly reasons: readonly string[]
  readonly label: string
}

export function UrgencyBasis({ reasons, label }: UrgencyBasisProps) {
  const { t } = useTranslation()
  const texts = orderedReasons(reasons).flatMap((reason) => {
    const key = urgencyReasonText(reason)
    return key === null ? [] : [{ reason, text: t(key) }]
  })
  if (texts.length === 0) return null
  return (
    <div className={styles.basis}>
      <p className={styles.label}>{label}</p>
      <ul className={styles.reasons}>
        {texts.map((item) => (
          <li key={item.reason}>{item.text}</li>
        ))}
      </ul>
    </div>
  )
}

interface UrgencySummaryProps {
  readonly level: Urgency
  readonly title: string
  readonly reasons?: readonly string[]
  readonly reasonsLabel?: string
  readonly meaning?: boolean
}

export function UrgencySummary({
  level,
  title,
  reasons = [],
  reasonsLabel,
  meaning = true,
}: UrgencySummaryProps) {
  const { t } = useTranslation()
  return (
    <div className={styles.summary}>
      <p className={styles.level}>
        <StatusBadge tone={URGENCY_TONE[level]} icon={URGENCY_ICON[level]}>
          {title}
        </StatusBadge>
        {meaning ? <span>{t(URGENCY_MEANING[level])}</span> : null}
      </p>
      {reasonsLabel === undefined ? null : <UrgencyBasis reasons={reasons} label={reasonsLabel} />}
    </div>
  )
}
