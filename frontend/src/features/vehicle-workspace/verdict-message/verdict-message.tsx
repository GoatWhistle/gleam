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
  verdictAction,
  WARNING_ICON,
  WARNING_TEXT,
} from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { Banner, DataText, Icon, StatusBadge } from "@/shared/ui"
import { MessageShell } from "../message-shell/message-shell"
import { spokenText } from "../message-shell/spoken-text"
import { VerdictBasis } from "../verdict-basis/verdict-basis"
import { VerdictFacts } from "../verdict-facts/verdict-facts"
import styles from "./verdict-message.module.css"

export function verdictAnchor(session: string): string {
  return `verdict-${session}`
}

interface VerdictMessageProps {
  readonly diagnosis: Diagnosis
  readonly time: string
  readonly fresh: boolean
  readonly actions?: ReactNode
}

function showsAdvice(diagnosis: Diagnosis): boolean {
  const { outcome, risk, warnings } = diagnosis.verdict
  if (outcome !== "anomaly") return true
  return (risk === null || risk === undefined) && !warnings.includes("recheck_required")
}

export function VerdictMessage({ diagnosis, time, fresh, actions }: VerdictMessageProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const { outcome, warnings } = diagnosis.verdict
  const kind = OUTCOME_KIND[outcome]
  const action = verdictAction(diagnosis)
  const unit = diagnosis.anomaly_title ?? diagnosis.anomaly_type
  const finding = kind === "finding" && unit !== null
  const speech = spokenText([
    t(action.label),
    finding ? `${t(OUTCOME_LABEL[outcome])}: ${unit}` : t(OUTCOME_LABEL[outcome]),
    showsAdvice(diagnosis) ? t(OUTCOME_ADVICE[outcome]) : null,
    diagnosis.heard.trim() === "" ? null : `${t("workspace:verdict.heard")}: ${diagnosis.heard}`,
  ])
  return (
    <MessageShell
      author="gleam"
      time={time}
      fresh={fresh}
      anchor={verdictAnchor(diagnosis.session_id)}
      speech={speech}
    >
      <article className={styles.card}>
        <p className={styles.check}>
          {t("workspace:verdict.check", { date: format.day(diagnosis.checked_at) })}
        </p>
        <p className={styles.action} data-tone={action.tone}>
          <Icon name={action.icon} />
          <span>{t(action.label)}</span>
        </p>
        <p className={styles.subject}>
          <StatusBadge tone={OUTCOME_TONE[outcome]} icon={OUTCOME_ICON[outcome]}>
            {t(OUTCOME_LABEL[outcome])}
          </StatusBadge>
          {finding ? <DataText tagged={false}>{unit}</DataText> : null}
        </p>
        {showsAdvice(diagnosis) ? <p>{t(OUTCOME_ADVICE[outcome])}</p> : null}
        {kind === "model_error" ? (
          <p className={styles.reported}>
            <span>{t("workspace:verdict.modelFault")}</span>
            <FaultCode code={diagnosis.anomaly_type} title={diagnosis.anomaly_title} />
          </p>
        ) : null}
        <VerdictFacts diagnosis={diagnosis} />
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
        {actions === undefined ? null : <div className={styles.actions}>{actions}</div>}
        <VerdictBasis diagnosis={diagnosis} />
      </article>
    </MessageShell>
  )
}
