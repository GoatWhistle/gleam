import {
  CheckStatus,
  type CheckSummary,
  checkSearch,
  FaultCode,
  type VehicleDetail,
} from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { ButtonLink, Icon, MonoText } from "@/shared/ui"
import styles from "./check-detail.module.css"

interface CheckDetailProps {
  readonly vehicle: VehicleDetail
  readonly check: CheckSummary
}

export function CheckDetail({ vehicle, check }: CheckDetailProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const ticket = vehicle.tickets.findLast((item) => item.session_id === check.session_id)
  const base = `/vehicles/${encodeURIComponent(vehicle.vehicle_id)}`
  return (
    <>
      <time dateTime={check.checked_at} className={styles.date}>
        {format.dateTime(check.checked_at)}
      </time>
      <MonoText>{check.session_id}</MonoText>
      <CheckStatus check={check} />
      {check.status === "anomaly" ? (
        <FaultCode code={check.anomaly_type} title={check.anomaly_title} />
      ) : null}
      {ticket === undefined ? null : (
        <span className={styles.ticket}>
          <Icon name="order" size="sm" />
          <MonoText>{ticket.ticket_id}</MonoText>
        </span>
      )}
      <ButtonLink
        to={`${base}${checkSearch(check.session_id)}`}
        icon="chat"
        variant="secondary"
        size="compact"
        className={styles.open}
      >
        {t("history:timeline.open")}
      </ButtonLink>
    </>
  )
}
