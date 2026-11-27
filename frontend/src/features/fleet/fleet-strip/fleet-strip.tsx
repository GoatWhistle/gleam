import type { CSSProperties } from "react"
import { BODY_ICON, type Vehicle, vehicleBody } from "@/entities/vehicle"
import { Icon } from "@/shared/ui"
import { type FleetFilter, matchesFleetFilter } from "../fleet-order"
import styles from "./fleet-strip.module.css"

interface FleetStripProps {
  readonly vehicles: readonly Vehicle[]
  readonly filter: FleetFilter
  readonly selectedId: string | undefined
}

function cellStyle(index: number): CSSProperties {
  return { "--cell": index } as CSSProperties
}

export function FleetStrip({ vehicles, filter, selectedId }: FleetStripProps) {
  return (
    <ol className={styles.strip} aria-hidden="true">
      {vehicles.map((vehicle, index) => {
        const body = vehicleBody(vehicle.vehicle_type)
        const previous = vehicles[index - 1]
        return (
          <li
            key={vehicle.vehicle_id}
            className={styles.cell}
            style={cellStyle(index)}
            title={vehicle.garage_no}
            data-status={vehicle.fleet_status}
            data-group-start={
              previous !== undefined && previous.fleet_status !== vehicle.fleet_status
                ? true
                : undefined
            }
            data-dimmed={matchesFleetFilter(vehicle, filter) ? undefined : true}
            data-selected={vehicle.vehicle_id === selectedId ? true : undefined}
          >
            <Icon name={body === null ? "vehicle" : BODY_ICON[body]} size="sm" />
          </li>
        )
      })}
    </ol>
  )
}
