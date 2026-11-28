import {
  type CheckSummary,
  scoreTrend,
  TREND_ICON,
  TREND_TONE,
  type Trend,
  trendChecks,
} from "@/entities/vehicle"
import { type MessageKey, useFormatters, useTranslation } from "@/shared/i18n"
import { BarChart, type BarTone, Card, StatusBadge } from "@/shared/ui"
import { MessageShell } from "../message-shell/message-shell"
import { spokenText } from "../message-shell/spoken-text"
import styles from "./deviation-message.module.css"

const TREND_TEXT: Readonly<Record<Trend, MessageKey>> = {
  rising: "workspace:deviation.rising",
  stable: "workspace:deviation.stable",
  falling: "workspace:deviation.falling",
  unknown: "workspace:deviation.unknown",
}

const TONE_TEXT: Readonly<Record<BarTone, MessageKey>> = {
  good: "workspace:deviation.good",
  bad: "workspace:deviation.bad",
  missing: "workspace:deviation.missing",
}

function toneOf(check: CheckSummary): BarTone {
  if (check.status === "check_failed" || check.anomaly_score === null) return "missing"
  return check.status === "anomaly" ? "bad" : "good"
}

export const CHART_ANCHOR = "chart"

interface DeviationMessageProps {
  readonly checks: readonly CheckSummary[]
}

function useChangeText(checks: readonly CheckSummary[]): string | null {
  const { t } = useTranslation()
  const format = useFormatters()
  const window = trendChecks(checks)
  const first = window[0]
  const last = window.at(-1)
  if (window.length < 2 || first === undefined || last === undefined) return null
  return t("workspace:deviation.change", {
    day: format.day(first.checked_at),
    from: format.percent(first.anomaly_score ?? 0),
    to: format.percent(last.anomaly_score ?? 0),
  })
}

function Change({ checks }: DeviationMessageProps) {
  const text = useChangeText(checks)
  return text === null ? null : <p className="visually-hidden">{text}</p>
}

export function DeviationMessage({ checks }: DeviationMessageProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const trend = scoreTrend(checks)
  const change = useChangeText(checks)
  return (
    <MessageShell
      author="gleam"
      anchor={CHART_ANCHOR}
      speech={spokenText([t("workspace:deviation.title"), t(TREND_TEXT[trend]), change])}
    >
      <Card
        as="article"
        variant="plain"
        className={styles.card}
        title={<span className={styles.heading}>{t("workspace:deviation.title")}</span>}
      >
        <p>{t("workspace:deviation.lead")}</p>
        <div className={styles.summary}>
          <StatusBadge tone={TREND_TONE[trend]} icon={TREND_ICON[trend]}>
            {t(TREND_TEXT[trend])}
          </StatusBadge>
          <Change checks={checks} />
        </div>
        <BarChart
          title={t("workspace:deviation.chart")}
          bars={checks.map((check) => {
            const tone = toneOf(check)
            return {
              key: check.session_id,
              label: format.day(check.checked_at),
              value: check.anomaly_score,
              valueText:
                tone === "missing"
                  ? t("workspace:deviation.none")
                  : format.percent(check.anomaly_score ?? 0),
              tone,
              toneText: t(TONE_TEXT[tone]),
            }
          })}
        />
        <ul className={styles.legend}>
          <li>
            <StatusBadge tone="success" icon="success">
              {t("workspace:deviation.good")}
            </StatusBadge>
          </li>
          <li>
            <StatusBadge tone="danger" icon="alert">
              {t("workspace:deviation.bad")}
            </StatusBadge>
          </li>
          {checks.some((check) => toneOf(check) === "missing") ? (
            <li>
              <StatusBadge tone="neutral" icon="minus">
                {t("workspace:deviation.missing")}
              </StatusBadge>
            </li>
          ) : null}
        </ul>
      </Card>
    </MessageShell>
  )
}
