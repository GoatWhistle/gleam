import type { ReactNode } from "react"
import {
  type Diagnosis,
  FaultCode,
  OUTCOME_ADVICE,
  OUTCOME_ICON,
  OUTCOME_KIND,
  OUTCOME_LABEL,
  OUTCOME_TONE,
  RECHECK_CONFIDENCE,
  URGENCY_LABEL,
  UrgencySummary,
  WARNING_ICON,
  WARNING_TEXT,
} from "@/entities/vehicle"
import { RichMessage, useFormatters, useTranslation } from "@/shared/i18n"
import { Banner, Icon, MonoText, StatusBadge } from "@/shared/ui"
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
  const { outcome, warnings, risk, risk_reasons: riskReasons } = diagnosis.verdict
  const kind = OUTCOME_KIND[outcome]
  return (
    <MessageShell author="gleam" time={time} fresh={fresh}>
      <p className={styles.check}>
        <RichMessage
          messageKey="workspace:verdict.check"
          values={{ session: diagnosis.session_id, date: format.day(diagnosis.checked_at) }}
          parts={{ id: <MonoText /> }}
        />
      </p>
      <div className={styles.headline}>
        <StatusBadge tone={OUTCOME_TONE[outcome]} icon={OUTCOME_ICON[outcome]} size="large">
          {t(OUTCOME_LABEL[outcome])}
        </StatusBadge>
        {kind === "finding" ? (
          <FaultCode code={diagnosis.anomaly_type} title={diagnosis.anomaly_title} />
        ) : null}
      </div>
      <p className={styles.advice}>{t(OUTCOME_ADVICE[outcome])}</p>
      {kind === "model_error" ? (
        <p className={styles.reported}>
          <span>{t("workspace:verdict.modelFault")}</span>
          <FaultCode code={diagnosis.anomaly_type} title={diagnosis.anomaly_title} />
        </p>
      ) : null}
      {risk === null || risk === undefined ? null : (
        <UrgencySummary
          level={risk}
          reasons={riskReasons}
          title={t("workspace:verdict.risk", { level: t(URGENCY_LABEL[risk]) })}
          reasonsLabel={t("workspace:verdict.riskBasis")}
        />
      )}
      {kind === "finding" ? <VerdictMetrics diagnosis={diagnosis} /> : null}
      {warnings.length > 0 ? (
        <Banner tone="warning" icon="alert" title={t("workspace:verdict.warnings")}>
          <ul className={styles.warnings}>
            {warnings.map((warning) => (
              <li key={warning} className={styles.warning}>
                <Icon name={WARNING_ICON[warning]} size="sm" />
                {t(WARNING_TEXT[warning], { threshold: format.number(RECHECK_CONFIDENCE, 2) })}
              </li>
            ))}
          </ul>
        </Banner>
      ) : null}
      <VerdictBasis diagnosis={diagnosis} />
      {actions === undefined ? null : <div className={styles.actions}>{actions}</div>}
    </MessageShell>
  )
}
