import type { ReactNode } from "react"
import {
  BODY_LABEL,
  FleetStatusBadge,
  FUEL_LABEL,
  fuelKind,
  type Vehicle,
  VehicleIcon,
  vehicleBody,
  vehicleName,
} from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { DataText, Icon, type IconName } from "@/shared/ui"
import styles from "./vehicle-identity.module.css"

interface VehicleIdentityProps {
  readonly vehicle: Vehicle
}

interface Fact {
  readonly key: string
  readonly icon: IconName
  readonly label: string
  readonly value: ReactNode
}

export function VehicleIdentity({ vehicle }: VehicleIdentityProps) {
  const { t } = useTranslation()
  const body = vehicleBody(vehicle.vehicle_type)
  const fuel = fuelKind(vehicle.fuel)
  const facts: readonly Fact[] = [
    {
      key: "garage",
      icon: "garage",
      label: t("vehicle:field.garage"),
      value: <DataText tagged={false}>{vehicle.garage_no}</DataText>,
    },
    {
      key: "engine",
      icon: "engine",
      label: t("vehicle:field.engine"),
      value: <DataText tagged={false}>{vehicle.engine_model}</DataText>,
    },
    {
      key: "fuel",
      icon: "fuel",
      label: t("vehicle:field.fuel"),
      value: fuel === null ? <DataText>{vehicle.fuel}</DataText> : t(FUEL_LABEL[fuel]),
    },
    {
      key: "body",
      icon: "vehicle",
      label: t("vehicle:field.body"),
      value: body === null ? <DataText>{vehicle.vehicle_type}</DataText> : t(BODY_LABEL[body]),
    },
  ]
  return (
    <header className={styles.identity}>
      <VehicleIcon vehicleType={vehicle.vehicle_type} size="large" />
      <div className={styles.name}>
        <h1 className={styles.title}>
          <DataText tagged={false}>{vehicleName(vehicle)}</DataText>
        </h1>
        <p className={styles.position}>
          <span className={styles.plate}>
            <span className="visually-hidden">{t("vehicle:field.plate")}</span>
            {vehicle.vehicle_id}
          </span>
          <span className={styles.status}>
            <span className="visually-hidden">{t("vehicle:fleet.label")}</span>
            <FleetStatusBadge status={vehicle.fleet_status} />
          </span>
        </p>
      </div>
      <dl className={styles.facts}>
        {facts.map((fact) => (
          <div key={fact.key}>
            <dt>
              <Icon name={fact.icon} size="sm" />
              {fact.label}
            </dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>
    </header>
  )
}
