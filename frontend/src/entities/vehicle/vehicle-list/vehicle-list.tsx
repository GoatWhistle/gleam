import type { ReactNode } from "react"
import type { Vehicle } from "../vehicle.types"
import styles from "./vehicle-list.module.css"

interface VehicleListProps {
  readonly label: string
  readonly vehicles: readonly Vehicle[]
  readonly row: (vehicle: Vehicle) => ReactNode
}

export function VehicleList({ label, vehicles, row }: VehicleListProps) {
  return (
    <ul className={styles.list} aria-label={label}>
      {vehicles.map((vehicle) => (
        <li key={vehicle.vehicle_id}>{row(vehicle)}</li>
      ))}
    </ul>
  )
}
