import { useMemo } from "react"
import { useVehicles } from "@/entities/vehicle"
import { useErrorText, useTranslation } from "@/shared/i18n"
import { useLoadingIndicator } from "@/shared/motion"
import { EmptyState, ErrorState, TabLinks } from "@/shared/ui"
import styles from "./fleet.module.css"
import { FleetAnalytics } from "./fleet-analytics/fleet-analytics"
import { FleetLoading } from "./fleet-loading/fleet-loading"
import { fleetOrder } from "./fleet-order"
import { FleetQueue } from "./fleet-queue/fleet-queue"
import { ANALYTICS_SEARCH, useFleetView } from "./use-fleet-view"

function ViewTabs() {
  const { t } = useTranslation()
  const view = useFleetView()
  return (
    <TabLinks
      label={t("fleet:views.label")}
      items={[
        {
          key: "queue",
          to: { search: "" },
          label: t("fleet:views.queue"),
          icon: "repair",
          current: view === "queue",
        },
        {
          key: "analytics",
          to: { search: ANALYTICS_SEARCH },
          label: t("fleet:views.analytics"),
          icon: "chart",
          current: view === "analytics",
        },
      ]}
    />
  )
}

function FleetBody() {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const query = useVehicles()
  const view = useFleetView()
  const indicator = useLoadingIndicator({
    pending: query.isFetching,
    hasData: query.data !== undefined,
  })
  const ordered = useMemo(() => fleetOrder(query.data ?? []), [query.data])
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
  return (
    <>
      {query.isRefetchError ? (
        <ErrorState
          title={t("fleet:refreshFailed")}
          description={errorText(query.error)}
          onRetry={() => void query.refetch()}
          retryPending={query.isFetching}
        />
      ) : null}
      {view === "analytics" ? (
        <FleetAnalytics vehicles={ordered} />
      ) : (
        <FleetQueue vehicles={ordered} />
      )}
    </>
  )
}

export function Fleet() {
  return (
    <div className={styles.fleet}>
      <ViewTabs />
      <FleetBody />
    </div>
  )
}
