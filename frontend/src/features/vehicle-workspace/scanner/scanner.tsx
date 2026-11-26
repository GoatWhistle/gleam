import { FaultCodes, type VehicleDetail } from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { Card, Icon, NoValue } from "@/shared/ui"
import styles from "./scanner.module.css"

const CHANNELS = ["rpm", "coolant", "voltage"] as const

interface ScannerProps {
  readonly vehicle: VehicleDetail | undefined
}

export function Scanner({ vehicle }: ScannerProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  return (
    <div className={styles.scanner}>
      <Card variant="plain" title={t("vehicle:scanner.parameters")}>
        <dl className={styles.readings}>
          {CHANNELS.map((channel) => {
            const reading = vehicle?.readings.find(({ key }) => key === channel)
            return (
              <div key={channel} className={styles.channel}>
                <dt>
                  <Icon name={channel} size="sm" />
                  {t(`vehicle:scanner.label.${channel}`)}
                </dt>
                <dd>
                  {reading ? (
                    format.number(reading.value, Number.isInteger(reading.value) ? 0 : 1)
                  ) : (
                    <NoValue />
                  )}
                  {reading ? <small>{t(`vehicle:scanner.unit.${channel}`)}</small> : null}
                </dd>
              </div>
            )
          })}
        </dl>
      </Card>
      {vehicle ? (
        <Card variant="plain" title={t("vehicle:scanner.codes")}>
          {vehicle.codes.length ? (
            <FaultCodes codes={vehicle.codes} />
          ) : (
            <p className={styles.noCodes}>{t("vehicle:scanner.noCodes")}</p>
          )}
        </Card>
      ) : null}
    </div>
  )
}
