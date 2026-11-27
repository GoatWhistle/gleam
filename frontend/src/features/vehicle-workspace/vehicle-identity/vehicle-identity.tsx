import type { ReactNode } from "react"
import { VehicleScene } from "@/entities/scene3d"
import {
  BODY_LABEL,
  checkState,
  FleetStatusBadge,
  FUEL_LABEL,
  fuelKind,
  useSelectedCheck,
  type VehicleDetail,
  vehicleBody,
  vehicleName,
} from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { DataText } from "@/shared/ui"
import styles from "./vehicle-identity.module.css"

interface VehicleIdentityProps {
  readonly vehicle: VehicleDetail
}

function Spec({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className={styles.spec}>
      <dt className={styles.term}>{label}</dt>
      <dd className={styles.value}>{children}</dd>
    </div>
  )
}

export function VehicleIdentity({ vehicle }: VehicleIdentityProps) {
  const { t } = useTranslation()
  const { selected } = useSelectedCheck(vehicle.checks)
  const body = vehicleBody(vehicle.vehicle_type)
  const fuel = fuelKind(vehicle.fuel)
  const name = vehicleName(vehicle)
  const anomaly = checkState(selected) === "anomaly"
  return (
    <header>
      <VehicleScene
        shape={body}
        label={t("vehicle:scene.vehicle", { name })}
        faultCode={anomaly ? (selected?.anomaly_type ?? null) : null}
        header={
          <>
            <h1 className={styles.title}>
              <DataText tagged={false}>{name}</DataText>
            </h1>
            <span className={styles.garage}>
              <span className="visually-hidden">{t("vehicle:field.garage")}</span>
              <DataText tagged={false}>{vehicle.garage_no}</DataText>
            </span>
          </>
        }
        footer={
          <dl className={styles.specs}>
            <Spec label={t("vehicle:fleet.label")}>
              <FleetStatusBadge status={vehicle.fleet_status} />
            </Spec>
            {anomaly && selected?.anomaly_title ? (
              <Spec label={t("vehicle:engine.fault")}>
                <DataText tagged={false}>{selected.anomaly_title}</DataText>
              </Spec>
            ) : null}
            <Spec label={t("vehicle:field.plate")}>
              <span className={styles.plate}>{vehicle.vehicle_id}</span>
            </Spec>
            <Spec label={t("vehicle:field.body")}>
              {body === null ? <DataText>{vehicle.vehicle_type}</DataText> : t(BODY_LABEL[body])}
            </Spec>
            <Spec label={t("vehicle:field.engine")}>
              <DataText tagged={false}>{vehicle.engine_model}</DataText>
            </Spec>
            <Spec label={t("vehicle:field.fuel")}>
              {fuel === null ? <DataText>{vehicle.fuel}</DataText> : t(FUEL_LABEL[fuel])}
            </Spec>
          </dl>
        }
      />
    </header>
  )
}
