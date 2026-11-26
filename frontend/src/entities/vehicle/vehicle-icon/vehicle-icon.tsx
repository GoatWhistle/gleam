import { clsx } from "clsx"
import { Icon } from "@/shared/ui"
import { BODY_ICON, vehicleBody } from "../vehicle-terms"
import styles from "./vehicle-icon.module.css"

interface VehicleIconProps {
  readonly vehicleType: string
  readonly size?: "regular" | "large"
}

export function VehicleIcon({ vehicleType, size = "regular" }: VehicleIconProps) {
  const body = vehicleBody(vehicleType)
  return (
    <span className={clsx(styles.tile, size === "large" && styles.large)}>
      <Icon name={body === null ? "vehicle" : BODY_ICON[body]} size="lg" />
    </span>
  )
}
