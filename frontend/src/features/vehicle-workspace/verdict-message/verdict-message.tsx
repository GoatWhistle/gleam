import type { ReactNode } from "react"
import {
  type Diagnosis,
  FaultCode,
  OUTCOME_ADVICE,
  OUTCOME_ICON,
  OUTCOME_LABEL,
  OUTCOME_TONE,
  RECHECK_CONFIDENCE,
  WARNING_ICON,
  WARNING_TEXT,
} from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { Banner, StatusBadge } from "@/shared/ui"
import { MessageShell } from "../message-shell/message-shell"
import { VerdictBasis } from "../verdict-basis/verdict-basis"
import { VerdictMetrics } from "../verdict-metrics/verdict-metrics"
import styles from "./verdict-message.module.css"

interface VerdictMessageProps {
  readonly diagnosis: Diagnosis
  readonly time: string
  readonly fresh: boolean
  readonly actions?: ReactNode
}

export function VerdictMessage({ diagnosis, time, fresh, actions }: VerdictMessageProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const { outcome, warnings } = diagnosis.verdict
  const failed = outcome === "check_failed"
  return (
    <MessageShell author="gleam" time={time} fresh={fresh}>
      <p className={styles.check}>
        {t("workspace:verdict.check", {
          session: diagnosis.session_id,
          date: format.day(diagnosis.checked_at),
        })}
      </p>
      <div className={styles.headline}>
        <StatusBadge tone={OUTCOME_TONE[outcome]} icon={OUTCOME_ICON[outcome]} size="large">
          {t(OUTCOME_LABEL[outcome])}
        </StatusBadge>
        {failed ? null : (
          <FaultCode code={diagnosis.anomaly_type} title={diagnosis.anomaly_title} />
        )}
      </div>
      <p className={styles.advice}>{t(OUTCOME_ADVICE[outcome])}</p>
      {failed ? null : <VerdictMetrics diagnosis={diagnosis} />}
      {warnings.length > 0 ? (
        <ul className={styles.warnings} aria-label={t("workspace:verdict.warnings")}>
          {warnings.map((warning) => (
            <li key={warning}>
              <Banner tone="warning" icon={WARNING_ICON[warning]}>
                {t(WARNING_TEXT[warning], { threshold: format.number(RECHECK_CONFIDENCE, 2) })}
              </Banner>
            </li>
          ))}
        </ul>
      ) : null}
      <VerdictBasis diagnosis={diagnosis} />
      {actions === undefined ? null : <div className={styles.actions}>{actions}</div>}
    </MessageShell>
  )
}
