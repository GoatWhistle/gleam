import {
  FleetStatusBadge,
  useVehicle,
  type Vehicle,
  VehicleIcon,
  vehicleName,
} from "@/entities/vehicle"
import { useErrorText, useTranslation } from "@/shared/i18n"
import { DataText, ErrorState, Icon, Skeleton } from "@/shared/ui"
import { CheckHistory } from "../check-history/check-history"
import { FleetReasonList } from "../fleet-reason-list/fleet-reason-list"
import { TicketHistory } from "../ticket-history/ticket-history"
import styles from "./vehicle-history.module.css"

interface VehicleHistoryProps {
  readonly vehicle: Vehicle
}

function Identity({ vehicle }: VehicleHistoryProps) {
  const { t } = useTranslation()
  return (
    <header className={styles.header}>
      <VehicleIcon vehicleType={vehicle.vehicle_type} />
      <div className={styles.identity}>
        <p className={styles.meta}>
          <DataText tagged={false}>{vehicleName(vehicle)}</DataText>
          <span className={styles.plate}>{vehicle.vehicle_id}</span>
        </p>
        <p className={styles.meta}>
          <Icon name="engine" size="sm" label={t("vehicle:field.engine")} />
          <DataText tagged={false}>{vehicle.engine_model}</DataText>
        </p>
      </div>
      <FleetStatusBadge status={vehicle.fleet_status} />
    </header>
  )
}

function Details({ vehicle }: { readonly vehicle: Vehicle }) {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const query = useVehicle(vehicle.vehicle_id)
  if (query.isPending) return <Skeleton shape="block" />
  if (!query.data)
    return (
      <ErrorState
        icon="history"
        title={t("fleet:history.unavailable")}
        description={errorText(query.error)}
        onRetry={() => void query.refetch()}
        retryPending={query.isFetching}
      />
    )
  return (
    <>
      <CheckHistory checks={query.data.checks} />
      <TicketHistory vehicle={vehicle} tickets={query.data.tickets} />
    </>
  )
}

export function VehicleHistory({ vehicle }: VehicleHistoryProps) {
  return (
    <div className={styles.history}>
      <Identity vehicle={vehicle} />
      <FleetReasonList vehicle={vehicle} />
      <Details vehicle={vehicle} />
    </div>
  )
}
