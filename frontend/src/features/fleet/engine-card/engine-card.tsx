import { useMemo } from "react"
import { FLEET_STATUSES, type Vehicle } from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { Card, DataText } from "@/shared/ui"
import { engineLoads } from "../fleet-insights"
import { ShareRow } from "../share-row/share-row"
import { countStyle } from "../status-bar"
import styles from "./engine-card.module.css"

interface EngineCardProps {
  readonly vehicles: readonly Vehicle[]
}

export function EngineCard({ vehicles }: EngineCardProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const loads = useMemo(() => engineLoads(vehicles), [vehicles])
  const largest = Math.max(1, ...loads.map((load) => load.total))
  return (
    <Card
      title={t("fleet:engines.title")}
      description={t("fleet:engines.description")}
      motionIndex={0}
    >
      <ul className={styles.rows}>
        {loads.map((load, index) => (
          <ShareRow
            key={load.engine}
            index={index}
            share={load.total / largest}
            label={
              <>
                <DataText tagged={false}>{load.engine}</DataText>
                <span className="visually-hidden">
                  {t("fleet:engines.label", {
                    quarantine: format.integer(load.counts.quarantine),
                    attention: format.integer(load.counts.attention),
                    normal: format.integer(load.counts.normal),
                  })}
                </span>
              </>
            }
            value={
              <span className={styles.value} aria-hidden="true">
                <strong
                  className={styles.part}
                  data-alarm={load.counts.quarantine > 0 || undefined}
                >
                  {format.integer(load.counts.quarantine)}
                </strong>
                {t("fleet:engines.of", { total: format.integer(load.total) })}
              </span>
            }
          >
            {FLEET_STATUSES.map((status) =>
              load.counts[status] > 0 ? (
                <span
                  key={status}
                  className={styles.segment}
                  data-status={status}
                  style={countStyle(load.counts[status])}
                />
              ) : null,
            )}
          </ShareRow>
        ))}
      </ul>
    </Card>
  )
}
