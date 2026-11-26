import { useVehicle } from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { useLoadingIndicator } from "@/shared/motion"
import { ButtonLink, Card, ErrorState, Skeleton } from "@/shared/ui"
import { Conversation } from "./conversation/conversation"
import { VehicleIdentity } from "./vehicle-identity/vehicle-identity"
import styles from "./vehicle-workspace.module.css"

interface VehicleWorkspaceProps {
  readonly id: string
}

export function VehicleWorkspace({ id }: VehicleWorkspaceProps) {
  const { t } = useTranslation()
  const query = useVehicle(id)
  const vehicle = query.data
  const indicator = useLoadingIndicator({
    pending: query.isFetching,
    hasData: vehicle !== undefined,
  })
  const loading = query.isPending || indicator === "skeleton"
  return (
    <div className={styles.workspace}>
      <div className={styles.identity}>
        <ButtonLink to="/" icon="back" variant="ghost" size="compact">
          {t("vehicle:garage")}
        </ButtonLink>
        {vehicle ? (
          <VehicleIdentity vehicle={vehicle} />
        ) : (
          <h1 className={styles.title}>{t("vehicle:title")}</h1>
        )}
      </div>
      <div className={styles.body}>
        <Card aria-label={t("vehicle:panels.chat")}>
          {!vehicle && query.isError && !loading ? (
            <ErrorState
              title={t("vehicle:unavailable.chat")}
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
          <Conversation id={id} vehicle={vehicle} />
        </Card>
      </div>
    </div>
  )
}
