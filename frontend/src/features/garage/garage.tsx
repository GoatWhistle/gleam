import { useMemo } from "react"
import { useVehicles, VehicleRow } from "@/entities/vehicle"
import { useErrorText, useFormatters, useTranslation } from "@/shared/i18n"
import { useLoadingIndicator } from "@/shared/motion"
import { EmptyState, ErrorState, ScrollArea, Segmented, Skeleton } from "@/shared/ui"
import styles from "./garage.module.css"
import {
  FILTER_LABEL,
  filterCounts,
  GARAGE_FILTERS,
  garageOrder,
  matchesFilter,
} from "./garage-filter"
import { useGarageFilter } from "./use-garage-filter"

const SKELETON_ROWS = ["first", "second", "third", "fourth"]

interface GarageProps {
  readonly selectedId?: string | undefined
}

export function Garage({ selectedId }: GarageProps) {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const format = useFormatters()
  const query = useVehicles()
  const [filter, setFilter] = useGarageFilter()
  const indicator = useLoadingIndicator({
    pending: query.isFetching,
    hasData: query.data !== undefined,
  })
  const ordered = useMemo(() => garageOrder(query.data ?? []), [query.data])
  const counts = useMemo(() => filterCounts(query.data ?? []), [query.data])
  if (query.isPending || indicator === "skeleton")
    return (
      <div className={styles.loading} role="status" aria-label={t("common:state.loading")}>
        {indicator === "skeleton"
          ? SKELETON_ROWS.map((row) => <Skeleton key={row} shape="block" />)
          : null}
      </div>
    )
  if (!query.data)
    return (
      <ErrorState
        icon="vehicle"
        title={t("home:unavailable.title")}
        description={errorText(query.error)}
        onRetry={() => void query.refetch()}
        retryPending={query.isFetching}
      />
    )
  if (!query.data.length)
    return (
      <EmptyState
        icon="vehicle"
        title={t("home:empty.title")}
        description={t("home:empty.description")}
      />
    )
  const visible = ordered.filter((vehicle) => matchesFilter(vehicle, filter))
  return (
    <div className={styles.garage}>
      <ScrollArea className={styles.filters}>
        <Segmented
          label={t("home:filter.legend")}
          value={filter}
          onChange={setFilter}
          options={GARAGE_FILTERS.map((value) => ({
            value,
            label: t(FILTER_LABEL[value]),
            count: format.integer(counts[value]),
          }))}
        />
      </ScrollArea>
      {query.isRefetchError ? (
        <ErrorState
          title={t("home:refreshFailed")}
          description={errorText(query.error)}
          onRetry={() => void query.refetch()}
          retryPending={query.isFetching}
        />
      ) : null}
      {visible.length === 0 ? (
        <EmptyState
          icon="empty"
          title={t("home:filtered.title")}
          description={t("home:filtered.description")}
        />
      ) : (
        <ul className={styles.list} aria-label={t("home:list")}>
          {visible.map((vehicle) => (
            <li key={vehicle.vehicle_id}>
              <VehicleRow vehicle={vehicle} selected={vehicle.vehicle_id === selectedId} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
