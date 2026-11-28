import { useRef } from "react"
import { type useVehicles, type Vehicle, VehicleTile } from "@/entities/vehicle"
import { useErrorText, useTranslation } from "@/shared/i18n"
import { type LoadingIndicator, useFlip } from "@/shared/motion"
import { EmptyState, ErrorState, Skeleton } from "@/shared/ui"
import styles from "./garage.module.css"

const SKELETON_TILES = ["first", "second", "third", "fourth", "fifth", "sixth"]

function Tiles({
  vehicles,
  found,
}: {
  readonly vehicles: readonly Vehicle[]
  readonly found: boolean
}) {
  const { t } = useTranslation()
  const list = useRef<HTMLUListElement>(null)
  useFlip(list, vehicles.map((vehicle) => vehicle.vehicle_id).join(" "))
  return (
    <ul ref={list} className={styles.grid} aria-label={t("home:list")}>
      {vehicles.map((vehicle, index) => (
        <li key={vehicle.vehicle_id} data-flip-key={vehicle.vehicle_id}>
          <VehicleTile vehicle={vehicle} index={index} found={found} />
        </li>
      ))}
    </ul>
  )
}

interface GarageResultsProps {
  readonly query: ReturnType<typeof useVehicles>
  readonly indicator: LoadingIndicator
  readonly vehicles: readonly Vehicle[]
  readonly found: boolean
  readonly searching: boolean
}

function Status({ query, indicator }: Pick<GarageResultsProps, "query" | "indicator">) {
  const { t } = useTranslation()
  const errorText = useErrorText()
  if (query.isPending || indicator === "skeleton")
    return (
      <div className={styles.grid} role="status" aria-label={t("common:state.loading")}>
        {indicator === "skeleton"
          ? SKELETON_TILES.map((tile) => <Skeleton key={tile} shape="block" />)
          : null}
      </div>
    )
  if (query.data === undefined)
    return (
      <ErrorState
        icon="vehicle"
        title={t("home:unavailable.title")}
        description={errorText(query.error)}
        onRetry={() => void query.refetch()}
        retryPending={query.isFetching}
      />
    )
  return (
    <EmptyState
      icon="vehicle"
      title={t("home:empty.title")}
      description={t("home:empty.description")}
    />
  )
}

export function GarageResults({
  query,
  indicator,
  vehicles,
  found,
  searching,
}: GarageResultsProps) {
  const { t } = useTranslation()
  const loaded = query.data !== undefined && query.data.length > 0
  return (
    <div className={styles.results}>
      {loaded && indicator !== "skeleton" ? null : <Status query={query} indicator={indicator} />}
      {loaded && vehicles.length === 0 ? (
        <EmptyState
          icon="empty"
          title={t(searching ? "home:search.empty.title" : "home:filtered.title")}
          description={t(searching ? "home:search.empty.description" : "home:filtered.description")}
        />
      ) : null}
      {vehicles.length > 0 ? <Tiles vehicles={vehicles} found={found} /> : null}
    </div>
  )
}
