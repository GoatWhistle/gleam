import {
  CHECK_STATE_LABEL,
  CheckStatus,
  type CheckSummary,
  checkState,
  FaultCode,
} from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { BarChart, type BarDatum, Card } from "@/shared/ui"
import { HistoryLine } from "../history-line/history-line"
import styles from "./check-history.module.css"

interface CheckHistoryProps {
  readonly checks: readonly CheckSummary[]
}

function useBars(checks: readonly CheckSummary[]): BarDatum[] {
  const { t } = useTranslation()
  const format = useFormatters()
  return checks.map((check) => {
    const state = checkState(check)
    const score = state === "normal" || state === "anomaly" ? check.anomaly_score : null
    return {
      key: check.session_id,
      label: format.day(check.checked_at),
      value: score,
      valueText: score === null ? t("fleet:history.noScore") : format.percent(score),
      tone: score === null ? "missing" : state === "anomaly" ? "bad" : "good",
      toneText: t(CHECK_STATE_LABEL[state]),
    }
  })
}

export function CheckHistory({ checks }: CheckHistoryProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const bars = useBars(checks)
  if (checks.length === 0) return <p className={styles.empty}>{t("fleet:reason.no_check")}</p>
  return (
    <Card variant="plain" title={t("fleet:history.checks")}>
      <BarChart title={t("fleet:history.chart")} bars={bars} />
      <ol className={styles.checks}>
        {[...checks].reverse().map((check) => (
          <HistoryLine key={check.session_id}>
            <time className={styles.date} dateTime={check.checked_at}>
              {format.day(check.checked_at)}
            </time>
            <CheckStatus check={check} />
            {checkState(check) === "anomaly" ? (
              <FaultCode code={check.anomaly_type} title={check.anomaly_title} tagged={false} />
            ) : null}
          </HistoryLine>
        ))}
      </ol>
    </Card>
  )
}
