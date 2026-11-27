import type { ReactNode } from "react"
import { ORIGIN_LABEL, ORIGIN_PATH, useVehicle, type VehicleOrigin } from "@/entities/vehicle"
import { isApiError } from "@/shared/api"
import { useErrorText, useTranslation } from "@/shared/i18n"
import { useLoadingIndicator } from "@/shared/motion"
import { ButtonLink, EmptyState, ErrorState, Skeleton } from "@/shared/ui"
import { ChatPanel } from "./chat-panel/chat-panel"
import { EnginePanel } from "./engine-panel/engine-panel"
import { VehicleIdentity } from "./vehicle-identity/vehicle-identity"
import styles from "./vehicle-workspace.module.css"
import { type WorkspacePanel, WorkspaceTabs } from "./workspace-tabs/workspace-tabs"

interface VehicleWorkspaceProps {
  readonly id: string
  readonly origin: VehicleOrigin
  readonly panel: WorkspacePanel
  readonly history: ReactNode
  readonly layer?: ReactNode
}

function Missing({ origin }: { readonly origin: VehicleOrigin }) {
  const { t } = useTranslation()
  return (
    <EmptyState
      icon="vehicle"
      title={t("workspace:missing.title")}
      description={t("workspace:missing.description")}
      action={
        <ButtonLink to={ORIGIN_PATH[origin]} icon="back" variant="secondary">
          {t(ORIGIN_LABEL[origin])}
        </ButtonLink>
      }
    />
  )
}

export function VehicleWorkspace({ id, origin, panel, history, layer }: VehicleWorkspaceProps) {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const query = useVehicle(id)
  const vehicle = query.data
  const indicator = useLoadingIndicator({
    pending: query.isFetching,
    hasData: vehicle !== undefined,
  })
  return (
    <div className={styles.workspace} data-stale={indicator === "stale" || undefined}>
      <ButtonLink
        to={ORIGIN_PATH[origin]}
        icon="back"
        variant="ghost"
        size="compact"
        className={styles.back}
      >
        {t(ORIGIN_LABEL[origin])}
      </ButtonLink>
      {vehicle === undefined ? <h1 className={styles.title}>{t("vehicle:title")}</h1> : null}
      {vehicle === undefined && query.isPending ? (
        <div role="status" aria-label={t("common:state.loading")} className={styles.loading}>
          {indicator === "skeleton" ? <Skeleton shape="block" /> : null}
          {indicator === "skeleton" ? <Skeleton lines={4} /> : null}
        </div>
      ) : null}
      {vehicle === undefined && isApiError(query.error, "not_found") ? (
        <Missing origin={origin} />
      ) : null}
      {vehicle === undefined && query.isError && !isApiError(query.error, "not_found") ? (
        <ErrorState
          title={t("vehicle:unavailable.chat")}
          description={errorText(query.error)}
          onRetry={() => void query.refetch()}
          retryPending={query.isFetching}
        />
      ) : null}
      {vehicle === undefined ? null : (
        <div className={styles.layout}>
          <aside className={styles.aside}>
            <VehicleIdentity vehicle={vehicle} />
          </aside>
          <div className={styles.main}>
            <WorkspaceTabs vehicleId={vehicle.vehicle_id} active={panel} />
            {panel === "chat" ? <ChatPanel vehicle={vehicle} /> : history}
          </div>
          <aside className={styles.side}>
            <EnginePanel vehicle={vehicle} />
          </aside>
          {layer}
        </div>
      )}
    </div>
  )
}
