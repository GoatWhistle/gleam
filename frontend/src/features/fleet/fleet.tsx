import { useMemo } from "react"
import {
  FiguresLegend,
  FleetStatusBadge,
  useVehicles,
  VehicleList,
  VehicleRow,
  vehicleHref,
} from "@/entities/vehicle"
import { useErrorText, useTranslation } from "@/shared/i18n"
import { useLoadingIndicator } from "@/shared/motion"
import { Button, EmptyState, ErrorState, Skeleton } from "@/shared/ui"
import styles from "./fleet.module.css"
import { fleetCounts, fleetOrder, matchesFleetFilter } from "./fleet-order"
import { FleetReasonList } from "./fleet-reason-list/fleet-reason-list"
import { FleetSummary } from "./fleet-summary/fleet-summary"
import { useFleetFilter } from "./use-fleet-filter"

const SKELETON_TILES = ["quarantine", "attention", "normal", "all"]
const SKELETON_ROWS = ["first", "second", "third", "fourth"]

interface FleetLoadingProps {
  readonly visible: boolean
}

function FleetLoading({ visible }: FleetLoadingProps) {
  const { t } = useTranslation()
  return (
    <div className={styles.loading} role="status" aria-label={t("common:state.loading")}>
      {visible ? (
        <>
          <div className={styles.tiles}>
            {SKELETON_TILES.map((tile) => (
              <Skeleton key={tile} shape="block" />
            ))}
          </div>
          {SKELETON_ROWS.map((row) => (
            <Skeleton key={row} shape="block" />
          ))}
        </>
      ) : null}
    </div>
  )
}

export function Fleet() {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const query = useVehicles()
  const [filter, setFilter] = useFleetFilter()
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
  return (
    <div className={styles.fleet}>
      <FleetSummary counts={counts} value={filter} onChange={setFilter} />
      {query.isRefetchError ? (
        <ErrorState
          title={t("fleet:refreshFailed")}
          description={errorText(query.error)}
          onRetry={() => void query.refetch()}
          retryPending={query.isFetching}
        />
      ) : null}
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
        <>
          <FiguresLegend />
          <VehicleList
            label={t("fleet:list")}
            vehicles={visible}
            row={(vehicle) => (
              <VehicleRow
                vehicle={vehicle}
                to={`${vehicleHref(vehicle.vehicle_id)}/checks`}
                status={<FleetStatusBadge status={vehicle.fleet_status} />}
                details={<FleetReasonList vehicle={vehicle} />}
              />
            )}
          />
        </>
      )}
    </div>
  )
}
