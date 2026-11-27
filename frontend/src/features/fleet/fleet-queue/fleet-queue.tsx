import type { Vehicle } from "@/entities/vehicle"
import { useMediaQuery } from "@/shared/hooks"
import { useTranslation } from "@/shared/i18n"
import { Button, EmptyState } from "@/shared/ui"
import { awaitingTicket } from "../fleet-insights"
import { fleetCounts, matchesFleetFilter } from "../fleet-order"
import { FleetSummary } from "../fleet-summary/fleet-summary"
import { FleetTable } from "../fleet-table/fleet-table"
import { HistoryPanel } from "../history-panel/history-panel"
import { useFleetFilter } from "../use-fleet-filter"
import { useFleetSelection } from "../use-fleet-selection"
import styles from "./fleet-queue.module.css"

const DOCKED_QUERY = "(min-width: 75rem)"

interface FleetQueueProps {
  readonly vehicles: readonly Vehicle[]
}

export function FleetQueue({ vehicles }: FleetQueueProps) {
  const { t } = useTranslation()
  const [filter, setFilter] = useFleetFilter()
  const selection = useFleetSelection()
  const docked = useMediaQuery(DOCKED_QUERY)
  const visible = vehicles.filter((vehicle) => matchesFleetFilter(vehicle, filter))
  const requested = vehicles.find((vehicle) => vehicle.vehicle_id === selection.requested)
  const selected = requested ?? (docked ? visible[0] : undefined)
  return (
    <div className={styles.queue}>
      <FleetSummary counts={fleetCounts(vehicles)} value={filter} onChange={setFilter} />
      <div className={styles.workspace}>
        {visible.length === 0 ? (
          <EmptyState
            icon="empty"
            title={t("fleet:filtered.title")}
            description={t("fleet:filtered.description")}
            action={
              <Button variant="secondary" icon="fleet" onClick={() => setFilter("all")}>
                {t("fleet:summary.all")}
              </Button>
            }
          />
        ) : (
          <FleetTable
            vehicles={visible}
            filter={filter}
            awaiting={awaitingTicket(vehicles)}
            selectedId={selected?.vehicle_id}
            replace={docked}
          />
        )}
        <HistoryPanel
          vehicle={docked ? selected : requested}
          docked={docked}
          onClose={selection.clear}
        />
      </div>
    </div>
  )
}
