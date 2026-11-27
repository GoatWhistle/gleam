import { useMemo } from "react"
import { FaultCode, type Vehicle } from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { Card } from "@/shared/ui"
import { faultLoads } from "../fleet-insights"
import { ShareRow } from "../share-row/share-row"
import styles from "./fault-card.module.css"

interface FaultCardProps {
  readonly vehicles: readonly Vehicle[]
}

export function FaultCard({ vehicles }: FaultCardProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const faults = useMemo(() => faultLoads(vehicles), [vehicles])
  const largest = Math.max(1, ...faults.map((fault) => fault.count))
  return (
    <Card
      title={t("fleet:faults.title")}
      description={t("fleet:faults.description")}
      motionIndex={1}
    >
      {faults.length === 0 ? (
        <p className={styles.empty}>{t("fleet:faults.empty")}</p>
      ) : (
        <ol className={styles.rows}>
          {faults.map((fault, index) => (
            <ShareRow
              key={fault.code}
              index={index}
              share={fault.count / largest}
              label={
                <FaultCode code={fault.code} title={fault.title} tagged={false} flow="inline" />
              }
              value={
                <strong className={styles.count}>
                  <span className="visually-hidden">{t("fleet:faults.count")}</span>
                  {format.integer(fault.count)}
                </strong>
              }
            >
              <span className={styles.fill} />
            </ShareRow>
          ))}
        </ol>
      )}
    </Card>
  )
}
