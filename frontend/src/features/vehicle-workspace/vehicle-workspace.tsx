import type { ReactNode } from "react"
import { useVehicle } from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { useLoadingIndicator } from "@/shared/motion"
import { ButtonLink, Card, EmptyState, ErrorState, Skeleton } from "@/shared/ui"
import { Conversation } from "./conversation/conversation"
import { PanelNavigation, type WorkspacePanel } from "./panel-navigation/panel-navigation"
import { Scanner } from "./scanner/scanner"
import { VehicleIdentity } from "./vehicle-identity/vehicle-identity"
import styles from "./vehicle-workspace.module.css"
import { WorkOrder } from "./work-order/work-order"

interface VehicleWorkspaceProps {
  readonly id: string
  readonly panel: WorkspacePanel
  readonly inspection: ReactNode
}

export function VehicleWorkspace({ id, panel, inspection }: VehicleWorkspaceProps) {
  const { t } = useTranslation()
  const query = useVehicle(id)
  const vehicle = query.data
  const indicator = useLoadingIndicator({
    pending: query.isFetching,
    hasData: vehicle !== undefined,
  })
  const loading = Boolean(id && (query.isPending || indicator === "skeleton"))
  return (
    <div className={styles.workspace}>
      <div className={styles.identity}>
        {id ? (
          <ButtonLink to="/" icon="back" variant="ghost" size="compact">
            {t("vehicle:garage")}
          </ButtonLink>
        ) : null}
        {vehicle ? (
          <VehicleIdentity vehicle={vehicle} />
        ) : (
          <h1 className={styles.title}>{id ? t("vehicle:title") : t("vehicle:diagnostics")}</h1>
        )}
      </div>
      <div className={styles.body}>
        <PanelNavigation id={id} />
        <Card aria-label={t(`vehicle:panels.${panel}`)}>
          {!id ? (
            <EmptyState
              icon={panel}
              title={t(`vehicle:select.${panel}`)}
              action={
                <ButtonLink icon="vehicle" to="/" variant="secondary">
                  {t("vehicle:select.action")}
                </ButtonLink>
              }
            />
          ) : null}
          {id && !vehicle && query.isError && !loading ? (
            <ErrorState
              title={t(`vehicle:unavailable.${panel}`)}
              description={t("vehicle:unavailable.detail")}
              onRetry={() => void query.refetch()}
              retryPending={query.isFetching}
            />
          ) : null}
          {loading ? (
            <div role="status" aria-label={t("common:state.loading")} className={styles.loading}>
              {indicator === "skeleton" && <Skeleton lines={3} />}
            </div>
          ) : null}
          {panel === "chat" ? <Conversation id={id} vehicle={vehicle} /> : null}
          {panel === "scanner" ? <Scanner vehicle={vehicle} /> : null}
          {panel === "order" ? <WorkOrder id={id} vehicle={vehicle} /> : null}
        </Card>
      </div>
      {inspection}
    </div>
  )
}
