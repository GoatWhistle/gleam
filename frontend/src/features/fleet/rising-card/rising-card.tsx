import type { CSSProperties } from "react"
import { Link } from "react-router"
import {
  FLEET_VEHICLE_PARAM,
  fleetSelectionSearch,
  type Vehicle,
  vehicleName,
} from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { Card, DataText, Icon } from "@/shared/ui"
import { risingVehicles } from "../fleet-insights"
import { ShareRow } from "../share-row/share-row"
import styles from "./rising-card.module.css"

interface RisingCardProps {
  readonly vehicles: readonly Vehicle[]
  readonly motionIndex: number
}

function rangeStyle(from: number, to: number): CSSProperties {
  return { "--from": from, "--to": to } as CSSProperties
}

export function RisingCard({ vehicles, motionIndex }: RisingCardProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const rising = risingVehicles(vehicles)
  return (
    <Card
      title={t("fleet:rising.title")}
      description={t("fleet:rising.description")}
      motionIndex={motionIndex}
    >
      {rising.length === 0 ? (
        <p className={styles.empty}>{t("fleet:rising.empty")}</p>
      ) : (
        <ol className={styles.rows}>
          {rising.map(({ vehicle, from, to }, index) => (
            <ShareRow
              key={vehicle.vehicle_id}
              index={index}
              share={1}
              label={
                <Link
                  to={{ search: fleetSelectionSearch(vehicle.vehicle_id) }}
                  state={{ layer: FLEET_VEHICLE_PARAM }}
                  preventScrollReset
                  className={styles.vehicle}
                >
                  <strong className={styles.garage}>{vehicle.garage_no}</strong>
                  <DataText tagged={false}>{vehicleName(vehicle)}</DataText>
                </Link>
              }
              value={
                <span className={styles.range}>
                  <span aria-hidden="true">{format.percent(from)}</span>
                  <Icon name="forward" size="sm" className={styles.arrow} />
                  <strong className={styles.to} aria-hidden="true">
                    {format.percent(to)}
                  </strong>
                  <span className="visually-hidden">
                    {t("fleet:rising.range", {
                      from: format.percent(from),
                      to: format.percent(to),
                    })}
                  </span>
                </span>
              }
            >
              <span className={styles.before} style={rangeStyle(from, to)} />
              <span className={styles.rise} style={rangeStyle(from, to)} />
              <span className={styles.after} style={rangeStyle(from, to)} />
            </ShareRow>
          ))}
        </ol>
      )}
    </Card>
  )
}
