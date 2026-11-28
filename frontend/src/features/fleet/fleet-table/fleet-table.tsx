import {
  FLEET_STATUS_LABEL,
  FLEET_STATUSES,
  type FleetStatus,
  type Vehicle,
} from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { Disclosure } from "@/shared/ui"
import type { FleetFilter } from "../fleet-order"
import { FleetRow, FleetRowHead } from "../fleet-row/fleet-row"
import styles from "./fleet-table.module.css"

interface FleetTableProps {
  readonly vehicles: readonly Vehicle[]
  readonly filter: FleetFilter
  readonly selectedId: string | undefined
  readonly replace: boolean
}

interface RowsProps {
  readonly status: FleetStatus
  readonly vehicles: readonly Vehicle[]
  readonly selectedId: string | undefined
  readonly replace: boolean
}

function Rows({ status, vehicles, selectedId, replace }: RowsProps) {
  const { t } = useTranslation()
  return (
    <ul className={styles.rows} aria-label={t(FLEET_STATUS_LABEL[status])}>
      {vehicles.map((vehicle) => (
        <li key={vehicle.vehicle_id}>
          <FleetRow
            vehicle={vehicle}
            selected={vehicle.vehicle_id === selectedId}
            replace={replace}
          />
        </li>
      ))}
    </ul>
  )
}

export function FleetTable({ vehicles, filter, selectedId, replace }: FleetTableProps) {
  const { t } = useTranslation()
  const groups = FLEET_STATUSES.map((status) => ({
    status,
    vehicles: vehicles.filter((vehicle) => vehicle.fleet_status === status),
  })).filter((group) => group.vehicles.length > 0)
  return (
    <section className={styles.table} aria-label={t("fleet:list")}>
      <FleetRowHead />
      {groups.map((group) => {
        const rows = (
          <Rows
            key={group.status}
            status={group.status}
            vehicles={group.vehicles}
            selectedId={selectedId}
            replace={replace}
          />
        )
        if (filter !== "all" || group.status !== "normal") return rows
        return (
          <Disclosure
            key={group.status}
            summary={t("fleet:table.showNormal")}
            defaultOpen={group.vehicles.some((vehicle) => vehicle.vehicle_id === selectedId)}
          >
            {rows}
          </Disclosure>
        )
      })}
    </section>
  )
}
