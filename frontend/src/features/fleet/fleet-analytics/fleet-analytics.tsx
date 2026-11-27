import type { Vehicle } from "@/entities/vehicle"
import { EngineCard } from "../engine-card/engine-card"
import { FaultCard } from "../fault-card/fault-card"
import { RisingCard } from "../rising-card/rising-card"
import { TimelineCard } from "../timeline-card/timeline-card"
import styles from "./fleet-analytics.module.css"

interface FleetAnalyticsProps {
  readonly vehicles: readonly Vehicle[]
}

export function FleetAnalytics({ vehicles }: FleetAnalyticsProps) {
  return (
    <div className={styles.analytics}>
      <div className={styles.wide}>
        <TimelineCard />
      </div>
      <div className={styles.side}>
        <RisingCard vehicles={vehicles} motionIndex={1} />
      </div>
      <div className={styles.half}>
        <EngineCard vehicles={vehicles} motionIndex={2} />
      </div>
      <div className={styles.half}>
        <FaultCard vehicles={vehicles} motionIndex={3} />
      </div>
    </div>
  )
}
