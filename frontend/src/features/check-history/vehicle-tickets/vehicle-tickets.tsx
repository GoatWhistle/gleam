import { URGENCY_ICON, URGENCY_LABEL, URGENCY_TONE, type VehicleDetail } from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { Card, EmptyState, Icon, StatusBadge } from "@/shared/ui"
import styles from "./vehicle-tickets.module.css"

interface VehicleTicketsProps {
  readonly vehicle: VehicleDetail
}

export function VehicleTickets({ vehicle }: VehicleTicketsProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const draft = vehicle.ticket_draft
  const tickets = [...vehicle.tickets].reverse()
  return (
    <Card title={t("history:tickets.title")}>
      {tickets.length === 0 ? (
        <EmptyState
          icon="order"
          title={t("history:tickets.empty")}
          description={t("history:tickets.emptyHint")}
        />
      ) : (
        <ul className={styles.tickets}>
          {tickets.map((ticket) => (
            <li key={ticket.ticket_id} className={styles.ticket}>
              <span className={styles.number}>
                <Icon name="order" size="sm" />
                {ticket.ticket_id}
              </span>
              <span className={styles.meta}>
                <span>{t("history:tickets.check", { session: ticket.session_id })}</span>
                <time dateTime={ticket.created_at}>{format.dateTime(ticket.created_at)}</time>
              </span>
              {draft !== null && draft.id === ticket.draft_id ? (
                <StatusBadge tone={URGENCY_TONE[draft.urgency]} icon={URGENCY_ICON[draft.urgency]}>
                  {t("ticket:urgencyValue", { level: t(URGENCY_LABEL[draft.urgency]) })}
                </StatusBadge>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
