import { useState } from "react"
import { Link } from "react-router"
import {
  ANOMALY_SCORE_LINE,
  CheckFigures,
  CheckStatus,
  checkSearch,
  FaultCode,
  FiguresLegend,
  QUALITY_LABEL,
  useVehicle,
} from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { Card, Icon, LineChart, StatusBadge } from "@/shared/ui"
import { CheckDetail } from "./check-detail/check-detail"
import styles from "./check-history.module.css"
import { scoreTrend, TREND_ICON, TREND_LABEL, TREND_TONE } from "./check-trend"
import { VehicleTickets } from "./vehicle-tickets/vehicle-tickets"

interface CheckHistoryProps {
  readonly vehicleId: string
}

export function CheckHistory({ vehicleId }: CheckHistoryProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const { data: vehicle } = useVehicle(vehicleId)
  const [chosen, setChosen] = useState<string>()
  if (vehicle === undefined) return null
  const trend = scoreTrend(vehicle.checks)
  const base = `/vehicles/${encodeURIComponent(vehicle.vehicle_id)}`
  const selected = chosen ?? vehicle.checks.at(-1)?.session_id ?? ""
  return (
    <div className={styles.history}>
      <div className={styles.chart}>
        <Card
          title={t("history:chart.title")}
          description={
            vehicle.checks.some((check) => check.status === "check_failed")
              ? t("history:chart.descriptionGap")
              : t("history:chart.description")
          }
          actions={
            <StatusBadge tone={TREND_TONE[trend]} icon={TREND_ICON[trend]}>
              {t(TREND_LABEL[trend])}
            </StatusBadge>
          }
        >
          <LineChart
            title={t("history:chart.title")}
            ticks={[
              { value: 0, label: format.number(0, 0) },
              { value: 1, label: format.number(1, 0) },
            ]}
            threshold={{
              value: ANOMALY_SCORE_LINE,
              label: t("history:chart.threshold", { value: format.number(ANOMALY_SCORE_LINE, 2) }),
            }}
            choice={{ label: t("history:chart.choose"), value: selected, onChange: setChosen }}
            points={vehicle.checks.map((check) => {
              const score =
                check.anomaly_score === null ? "" : format.number(check.anomaly_score, 2)
              return {
                key: check.session_id,
                label: format.day(check.checked_at),
                value: check.status === "check_failed" ? null : check.anomaly_score,
                valueText: score,
                gapText: t("history:chart.gap"),
                summary: `${format.day(check.checked_at)}, ${check.session_id}, ${score || t("history:chart.gap")}`,
                detail: <CheckDetail vehicle={vehicle} check={check} />,
              }
            })}
          />
        </Card>
      </div>
      <Card title={t("history:timeline.title")}>
        <FiguresLegend />
        <ol className={styles.timeline}>
          {[...vehicle.checks].reverse().map((check) => (
            <li key={check.session_id}>
              <Link
                to={`${base}${checkSearch(check.session_id)}`}
                viewTransition
                className={styles.check}
              >
                <span className={styles.when}>
                  <time dateTime={check.checked_at} className={styles.date}>
                    {format.dateTime(check.checked_at)}
                  </time>
                  <span className={styles.session}>{check.session_id}</span>
                </span>
                <span className={styles.state}>
                  <CheckStatus check={check} />
                  {check.status === "anomaly" ? (
                    <FaultCode code={check.anomaly_type} title={check.anomaly_title} />
                  ) : null}
                </span>
                <span className={styles.figures}>
                  <CheckFigures check={check} />
                  {check.signal_quality === null ? null : (
                    <span className={styles.quality}>{t(QUALITY_LABEL[check.signal_quality])}</span>
                  )}
                </span>
                <span className="visually-hidden">{t("history:timeline.open")}</span>
                <Icon name="chevron" size="sm" className={styles.chevron} />
              </Link>
            </li>
          ))}
        </ol>
      </Card>
      <VehicleTickets vehicle={vehicle} />
    </div>
  )
}
