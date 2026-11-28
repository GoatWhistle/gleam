import { Link, useLocation } from "react-router"
import {
  CHECK_STATE_ICON,
  type CheckState,
  checkState,
  FaultCode,
  FLEET_VEHICLE_PARAM,
  FleetStatusIcon,
  fleetSelectionSearch,
  scoresTrend,
  TREND_ICON,
  TREND_LABEL,
  type Vehicle,
  vehicleName,
} from "@/entities/vehicle"
import { type MessageKey, useFormatters, useTranslation } from "@/shared/i18n"
import { DataText, Icon, NoValue } from "@/shared/ui"
import styles from "./fleet-row.module.css"

const PROBLEM_TEXT: Readonly<Record<Exclude<CheckState, "anomaly">, MessageKey>> = {
  check_failed: "fleet:reason.recording_failed",
  fault_mismatch: "fleet:reason.fault_mismatch",
  pending: "fleet:reason.no_check",
  normal: "fleet:reason.clean",
}

function Problem({ vehicle }: { readonly vehicle: Vehicle }) {
  const { t } = useTranslation()
  const check = vehicle.latest_check
  const state = checkState(check)
  if (state === "anomaly")
    return (
      <FaultCode
        code={check?.anomaly_type ?? null}
        title={check?.anomaly_title ?? null}
        tagged={false}
        flow="inline"
      />
    )
  if (state === "normal") return <span className="visually-hidden">{t(PROBLEM_TEXT[state])}</span>
  return (
    <span className={styles.note} data-state={state}>
      <Icon name={CHECK_STATE_ICON[state]} size="sm" />
      {t(PROBLEM_TEXT[state])}
    </span>
  )
}

function Score({ vehicle }: { readonly vehicle: Vehicle }) {
  const { t } = useTranslation()
  const format = useFormatters()
  const score = vehicle.latest_check?.anomaly_score ?? null
  if (score === null) return <span className="visually-hidden">{t("fleet:table.noScore")}</span>
  const trend = scoresTrend(vehicle.recent_scores)
  return (
    <>
      <span>
        <span className="visually-hidden">{t("fleet:table.score")}</span>
        {format.percent(score)}
      </span>
      {trend === "unknown" ? null : (
        <span className={styles.trend} data-trend={trend}>
          <Icon name={TREND_ICON[trend]} size="sm" label={t(TREND_LABEL[trend])} />
        </span>
      )}
    </>
  )
}

export function FleetRowHead() {
  const { t } = useTranslation()
  return (
    <div className={styles.head} aria-hidden="true">
      <span className={styles.identity}>{t("fleet:table.vehicle")}</span>
      <span className={styles.problem}>{t("fleet:table.fault")}</span>
      <span className={styles.score}>{t("fleet:table.score")}</span>
      <span className={styles.checked}>{t("fleet:table.checked")}</span>
      <span className={styles.ticket}>{t("fleet:table.ticket")}</span>
    </div>
  )
}

interface FleetRowProps {
  readonly vehicle: Vehicle
  readonly selected: boolean
  readonly replace: boolean
}

export function FleetRow({ vehicle, selected, replace }: FleetRowProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const location = useLocation()
  const check = vehicle.latest_check
  return (
    <Link
      to={{ search: fleetSelectionSearch(vehicle.vehicle_id) }}
      replace={replace}
      state={replace ? location.state : { layer: FLEET_VEHICLE_PARAM }}
      preventScrollReset
      className={styles.row}
      aria-current={selected ? "true" : undefined}
    >
      <span className={styles.icon}>
        <FleetStatusIcon status={vehicle.fleet_status} />
      </span>
      <span className={styles.identity}>
        <strong className={styles.garage}>{vehicle.garage_no}</strong>
        <span className={styles.meta}>
          <DataText tagged={false}>{vehicleName(vehicle)}</DataText>
          <span className={styles.plate}>{vehicle.vehicle_id}</span>
        </span>
      </span>
      <span className={styles.problem}>
        <Problem vehicle={vehicle} />
      </span>
      <span className={styles.score}>
        <Score vehicle={vehicle} />
      </span>
      <span className={styles.checked}>
        {check ? (
          <time dateTime={check.checked_at}>
            <span className="visually-hidden">{t("fleet:table.checked")}</span>
            {format.day(check.checked_at)}
          </time>
        ) : (
          <NoValue />
        )}
      </span>
      <span className={styles.ticket}>
        {vehicle.ticket ? (
          <span className={styles.number}>
            <span className="visually-hidden">{t("fleet:table.ticket")}</span>
            {vehicle.ticket.ticket_id}
          </span>
        ) : (
          <span className="visually-hidden">{t("fleet:table.noTicket")}</span>
        )}
      </span>
      <Icon name="chevron" size="sm" className={styles.arrow} />
    </Link>
  )
}
