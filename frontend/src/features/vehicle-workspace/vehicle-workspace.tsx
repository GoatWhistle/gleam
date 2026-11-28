import type { ReactNode } from "react"
import {
  ORIGIN_LABEL,
  ORIGIN_PATH,
  originHref,
  useVehicle,
  type VehicleDetail,
  type VehicleOrigin,
  vehicleName,
} from "@/entities/vehicle"
import { isApiError } from "@/shared/api"
import { useMediaQuery, useSearchLayer } from "@/shared/hooks"
import { useErrorText, useTranslation } from "@/shared/i18n"
import { useLoadingIndicator } from "@/shared/motion"
import { ButtonLink, DataText, Dialog, EmptyState, ErrorState, Skeleton } from "@/shared/ui"
import { ChatPanel } from "./chat-panel/chat-panel"
import { VehicleBar } from "./vehicle-bar/vehicle-bar"
import { VehicleIdentity } from "./vehicle-identity/vehicle-identity"
import styles from "./vehicle-workspace.module.css"

interface VehicleWorkspaceProps {
  readonly id: string
  readonly origin: VehicleOrigin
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

const WIDE = "(min-width: 64rem)"

interface CompactProps {
  readonly vehicle: VehicleDetail
  readonly origin: VehicleOrigin
  readonly layer?: ReactNode
}

function CompactLayout({ vehicle, origin, layer }: CompactProps) {
  const { t } = useTranslation()
  const about = useSearchLayer("about")
  return (
    <div className={styles.compact}>
      <VehicleBar
        vehicle={vehicle}
        backTo={originHref(origin, vehicle.vehicle_id)}
        backLabel={t(ORIGIN_LABEL[origin])}
        onAbout={() => about.open()}
      />
      <div className={styles.main}>
        <ChatPanel vehicle={vehicle} />
      </div>
      <Dialog
        open={about.value !== null}
        layout="sheet"
        onClose={about.close}
        title={<DataText tagged={false}>{vehicleName(vehicle)}</DataText>}
        description={<DataText tagged={false}>{vehicle.garage_no}</DataText>}
      >
        <VehicleIdentity vehicle={vehicle} inSheet />
      </Dialog>
      {layer}
    </div>
  )
}

function WideLayout({ vehicle, layer }: Omit<CompactProps, "origin">) {
  return (
    <div className={styles.layout}>
      <aside className={styles.aside}>
        <VehicleIdentity vehicle={vehicle} />
      </aside>
      <div className={styles.main}>
        <ChatPanel vehicle={vehicle} />
      </div>
      {layer}
    </div>
  )
}

function WorkspaceStates({
  query,
  origin,
  skeleton,
}: {
  readonly query: ReturnType<typeof useVehicle>
  readonly origin: VehicleOrigin
  readonly skeleton: boolean
}) {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const missing = isApiError(query.error, "not_found")
  return (
    <>
      <h1 className={styles.title}>{t("vehicle:title")}</h1>
      {query.isPending ? (
        <div role="status" aria-label={t("common:state.loading")} className={styles.loading}>
          {skeleton ? <Skeleton shape="block" /> : null}
          {skeleton ? <Skeleton lines={4} /> : null}
        </div>
      ) : null}
      {missing ? <Missing origin={origin} /> : null}
      {query.isError && !missing ? (
        <ErrorState
          title={t("vehicle:unavailable.chat")}
          description={errorText(query.error)}
          onRetry={() => void query.refetch()}
          retryPending={query.isFetching}
        />
      ) : null}
    </>
  )
}

export function VehicleWorkspace({ id, origin, layer }: VehicleWorkspaceProps) {
  const { t } = useTranslation()
  const query = useVehicle(id)
  const vehicle = query.data
  const wide = useMediaQuery(WIDE)
  const indicator = useLoadingIndicator({
    pending: query.isFetching,
    hasData: vehicle !== undefined,
  })
  const compact = vehicle !== undefined && !wide
  return (
    <div className={styles.workspace} data-stale={indicator === "stale" || undefined}>
      {compact ? null : (
        <ButtonLink
          to={originHref(origin, id)}
          icon="back"
          variant="ghost"
          size="compact"
          className={styles.back}
        >
          {t(ORIGIN_LABEL[origin])}
        </ButtonLink>
      )}
      {vehicle === undefined ? (
        <WorkspaceStates query={query} origin={origin} skeleton={indicator === "skeleton"} />
      ) : null}
      {compact ? <CompactLayout vehicle={vehicle} origin={origin} layer={layer} /> : null}
      {vehicle !== undefined && wide ? <WideLayout vehicle={vehicle} layer={layer} /> : null}
    </div>
  )
}
