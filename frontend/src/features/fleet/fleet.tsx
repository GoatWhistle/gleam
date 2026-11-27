import { useMemo } from "react"
import { useVehicles } from "@/entities/vehicle"
import { useMediaQuery } from "@/shared/hooks"
import { useErrorText, useTranslation } from "@/shared/i18n"
import { useLoadingIndicator } from "@/shared/motion"
import { Button, EmptyState, ErrorState, ScrollArea } from "@/shared/ui"
import { EngineCard } from "./engine-card/engine-card"
import { FaultCard } from "./fault-card/fault-card"
import styles from "./fleet.module.css"
import { awaitingTicket } from "./fleet-insights"
import { FleetLoading } from "./fleet-loading/fleet-loading"
import { fleetCounts, fleetOrder, matchesFleetFilter } from "./fleet-order"
import { FleetSummary } from "./fleet-summary/fleet-summary"
import { FleetTable } from "./fleet-table/fleet-table"
import { HistoryPanel } from "./history-panel/history-panel"
import { TimelineCard } from "./timeline-card/timeline-card"
import { useFleetFilter } from "./use-fleet-filter"
import { useFleetSelection } from "./use-fleet-selection"

const DOCKED_QUERY = "(min-width: 75rem)"

export function Fleet() {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const query = useVehicles()
  const [filter, setFilter] = useFleetFilter()
  const selection = useFleetSelection()
  const docked = useMediaQuery(DOCKED_QUERY)
  const indicator = useLoadingIndicator({
    pending: query.isFetching,
    hasData: query.data !== undefined,
  })
  const ordered = useMemo(() => fleetOrder(query.data ?? []), [query.data])
  const counts = useMemo(() => fleetCounts(query.data ?? []), [query.data])
  if (query.isPending || indicator === "skeleton")
    return <FleetLoading visible={indicator === "skeleton"} />
  if (!query.data)
    return (
      <ErrorState
        icon="fleet"
        title={t("fleet:unavailable.title")}
        description={errorText(query.error)}
        onRetry={() => void query.refetch()}
        retryPending={query.isFetching}
      />
    )
  if (!query.data.length)
    return (
      <EmptyState
        icon="vehicle"
        title={t("fleet:empty.title")}
        description={t("fleet:empty.description")}
      />
    )
  const visible = ordered.filter((vehicle) => matchesFleetFilter(vehicle, filter))
  const requested = ordered.find((vehicle) => vehicle.vehicle_id === selection.requested)
  const selected = requested ?? (docked ? visible[0] : undefined)
  return (
    <div className={styles.fleet}>
      <FleetSummary
        vehicles={ordered}
        counts={counts}
        awaiting={awaitingTicket(ordered)}
        value={filter}
        selectedId={selected?.vehicle_id}
        onChange={setFilter}
      />
      {query.isRefetchError ? (
        <ErrorState
          title={t("fleet:refreshFailed")}
          description={errorText(query.error)}
          onRetry={() => void query.refetch()}
          retryPending={query.isFetching}
        />
      ) : null}
      <ScrollArea className={styles.insights}>
        <EngineCard vehicles={ordered} />
        <FaultCard vehicles={ordered} />
        <TimelineCard />
      </ScrollArea>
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
