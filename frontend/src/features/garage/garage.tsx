import { useVehicles, VehicleRow } from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { useLoadingIndicator } from "@/shared/motion"
import { EmptyState, ErrorState, Skeleton } from "@/shared/ui"
import styles from "./garage.module.css"

export function Garage() {
  const { t } = useTranslation()
  const query = useVehicles()
  const indicator = useLoadingIndicator({
    pending: query.isFetching,
    hasData: query.data !== undefined,
  })
  if (query.isPending || indicator === "skeleton")
    return (
      <div className={styles.loading} role="status" aria-label={t("common:state.loading")}>
        {indicator === "skeleton" && <Skeleton lines={3} />}
      </div>
    )
  if (!query.data)
    return (
      <ErrorState
        className={styles.unavailable}
        icon="vehicle"
        title={t("home:unavailable.title")}
        description={t("home:unavailable.description")}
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
  return (
    <>
      {query.isRefetchError && (
        <ErrorState
          title={t("home:refreshFailed")}
          onRetry={() => void query.refetch()}
          retryPending={query.isFetching}
        />
      )}
      <ul aria-label={t("home:list")}>
        {query.data.map((vehicle) => (
          <li key={vehicle.id}>
            <VehicleRow vehicle={vehicle} />
          </li>
        ))}
      </ul>
    </>
  )
}
