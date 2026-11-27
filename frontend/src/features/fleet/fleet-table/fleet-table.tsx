import {
  FLEET_STATUS_LABEL,
  FLEET_STATUS_MEANING,
  FLEET_STATUSES,
  type FleetStatus,
  FleetStatusBadge,
  type Vehicle,
} from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { Card, Disclosure, StatusBadge } from "@/shared/ui"
import type { FleetFilter } from "../fleet-order"
import { FleetRow, FleetRowHead } from "../fleet-row/fleet-row"
import styles from "./fleet-table.module.css"

interface FleetTableProps {
  readonly vehicles: readonly Vehicle[]
  readonly filter: FleetFilter
  readonly awaiting: number
  readonly selectedId: string | undefined
  readonly replace: boolean
}

interface GroupProps {
  readonly status: FleetStatus
  readonly vehicles: readonly Vehicle[]
  readonly collapsed: boolean
  readonly awaiting: number
  readonly selectedId: string | undefined
  readonly replace: boolean
}

function Rows({
  status,
  vehicles,
  selectedId,
  replace,
}: Omit<GroupProps, "collapsed" | "awaiting">) {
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

function Group({ status, vehicles, collapsed, awaiting, selectedId, replace }: GroupProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const rows = (
    <Rows status={status} vehicles={vehicles} selectedId={selectedId} replace={replace} />
  )
  return (
    <Card
      variant="plain"
      title={<FleetStatusBadge status={status} size="large" />}
      description={t(FLEET_STATUS_MEANING[status])}
      actions={
        status === "quarantine" && awaiting > 0 ? (
          <StatusBadge tone="danger" icon="order">
            {t("fleet:summary.awaiting", { count: format.integer(awaiting) })}
          </StatusBadge>
        ) : undefined
      }
    >
      {collapsed ? (
        <Disclosure
          summary={t("fleet:table.showNormal")}
          defaultOpen={vehicles.some((vehicle) => vehicle.vehicle_id === selectedId)}
        >
          {rows}
        </Disclosure>
      ) : (
        rows
      )}
    </Card>
  )
}

export function FleetTable({ vehicles, filter, awaiting, selectedId, replace }: FleetTableProps) {
  const { t } = useTranslation()
  const groups = FLEET_STATUSES.map((status) => ({
    status,
    vehicles: vehicles.filter((vehicle) => vehicle.fleet_status === status),
  })).filter((group) => group.vehicles.length > 0)
  return (
    <section className={styles.table} aria-label={t("fleet:list")}>
      <FleetRowHead />
      {groups.map((group) => (
        <Group
          key={group.status}
          status={group.status}
          vehicles={group.vehicles}
          collapsed={filter === "all" && group.status === "normal"}
          awaiting={awaiting}
          selectedId={selectedId}
          replace={replace}
        />
      ))}
    </section>
  )
}
