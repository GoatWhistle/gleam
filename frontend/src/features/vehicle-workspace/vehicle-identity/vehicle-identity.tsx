import { clsx } from "clsx"
import { type ReactNode, useState } from "react"
import { VehicleScene } from "@/entities/scene3d"
import {
  BODY_LABEL,
  checkState,
  FleetStatusBadge,
  FUEL_LABEL,
  fuelKind,
  URGENCY_ICON,
  URGENCY_LABEL,
  URGENCY_TONE,
  useSelectedCheck,
  type VehicleDetail,
  vehicleBody,
  vehicleName,
} from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { DataText, StatusBadge } from "@/shared/ui"
import styles from "./vehicle-identity.module.css"

interface VehicleIdentityProps {
  readonly vehicle: VehicleDetail
  readonly inSheet?: boolean
}

interface SpecProps {
  readonly label: string
  readonly onHover?: (hovering: boolean) => void
  readonly children: ReactNode
}

function Spec({ label, onHover, children }: SpecProps) {
  return (
    <div
      className={styles.spec}
      onPointerEnter={onHover === undefined ? undefined : () => onHover(true)}
      onPointerLeave={onHover === undefined ? undefined : () => onHover(false)}
    >
      <dt className={styles.term}>{label}</dt>
      <dd className={styles.value}>{children}</dd>
    </div>
  )
}

export function VehicleIdentity({ vehicle, inSheet = false }: VehicleIdentityProps) {
  const { t } = useTranslation()
  const { selected } = useSelectedCheck(vehicle.checks)
  const body = vehicleBody(vehicle.vehicle_type)
  const fuel = fuelKind(vehicle.fuel)
  const name = vehicleName(vehicle)
  const anomaly = checkState(selected) === "anomaly"
  const [pointing, setPointing] = useState(false)
  const ticket = vehicle.tickets.at(-1)
  return (
    <header className={clsx(styles.identity, inSheet && styles.sheet)}>
      <VehicleScene
        shape={body}
        engineModel={vehicle.engine_model}
        label={t("vehicle:scene.vehicle", { name })}
        faultCode={anomaly ? (selected?.anomaly_type ?? null) : null}
        highlight={pointing}
        alwaysLive={inSheet}
        className={inSheet ? styles.sheet : undefined}
        header={
          inSheet ? null : (
            <>
              <h1 className={styles.title}>
                <DataText tagged={false}>{name}</DataText>
              </h1>
              <span className={styles.garage}>
                <span className="visually-hidden">{t("vehicle:field.garage")}</span>
                <DataText tagged={false}>{vehicle.garage_no}</DataText>
              </span>
            </>
          )
        }
        footer={
          <dl className={styles.specs}>
            <Spec label={t("vehicle:fleet.label")}>
              <FleetStatusBadge status={vehicle.fleet_status} />
            </Spec>
            {anomaly && selected?.anomaly_title ? (
              <Spec label={t("vehicle:engine.fault")} onHover={setPointing}>
                <DataText tagged={false}>{selected.anomaly_title}</DataText>
              </Spec>
            ) : null}
            {ticket === undefined ? null : (
              <Spec label={t("vehicle:field.ticket")}>
                <span className={styles.ticket}>
                  {ticket.ticket_id}
                  <StatusBadge
                    tone={URGENCY_TONE[ticket.urgency]}
                    icon={URGENCY_ICON[ticket.urgency]}
                  >
                    {t(URGENCY_LABEL[ticket.urgency])}
                  </StatusBadge>
                </span>
              </Spec>
            )}
            <Spec label={t("vehicle:field.plate")}>{vehicle.vehicle_id}</Spec>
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
