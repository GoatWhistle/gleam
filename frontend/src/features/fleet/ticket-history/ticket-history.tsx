import {
  type Ticket,
  URGENCY_ICON,
  URGENCY_LABEL,
  URGENCY_TONE,
  type Vehicle,
} from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { Card, StatusBadge } from "@/shared/ui"
import { HistoryLine } from "../history-line/history-line"
import styles from "./ticket-history.module.css"

interface TicketHistoryProps {
  readonly vehicle: Vehicle
  readonly tickets: readonly Ticket[]
}

function Tickets({ tickets }: { readonly tickets: readonly Ticket[] }) {
  const { t } = useTranslation()
  const format = useFormatters()
  return (
    <ol className={styles.tickets}>
      {[...tickets].reverse().map((ticket) => (
        <HistoryLine key={ticket.ticket_id}>
          <span className={styles.number}>{ticket.ticket_id}</span>
          <StatusBadge tone={URGENCY_TONE[ticket.urgency]} icon={URGENCY_ICON[ticket.urgency]}>
            {t(URGENCY_LABEL[ticket.urgency])}
          </StatusBadge>
          <time className={styles.date} dateTime={ticket.created_at}>
            {format.day(ticket.created_at)}
          </time>
        </HistoryLine>
      ))}
    </ol>
  )
}

export function TicketHistory({ vehicle, tickets }: TicketHistoryProps) {
  const { t } = useTranslation()
  const awaiting = vehicle.fleet_status === "quarantine" && !vehicle.ticket
  return (
    <Card variant="plain" titleSize="compact" title={t("fleet:history.tickets")}>
      {awaiting ? (
        <span className={styles.awaiting}>
          <StatusBadge tone="danger" icon="order">
            {t("fleet:history.awaiting")}
          </StatusBadge>
        </span>
      ) : null}
      {tickets.length > 0 ? <Tickets tickets={tickets} /> : null}
      {tickets.length === 0 && !awaiting ? (
        <p className={styles.empty}>{t("fleet:history.noTickets")}</p>
      ) : null}
    </Card>
  )
}
