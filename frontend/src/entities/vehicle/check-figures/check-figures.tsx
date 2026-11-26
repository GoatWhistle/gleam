import { useFormatters, useTranslation } from "@/shared/i18n"
import type { CheckSummary } from "../vehicle.types"
import styles from "./check-figures.module.css"

interface CheckFiguresProps {
  readonly check: CheckSummary
}

export function CheckFigures({ check }: CheckFiguresProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  if (check.anomaly_score === null && check.confidence === null) return null
  return (
    <dl className={styles.figures}>
      {check.anomaly_score === null ? null : (
        <div className={styles.figure}>
          <dt>{t("vehicle:check.score")}</dt>
          <dd className={styles.value}>{format.number(check.anomaly_score, 2)}</dd>
        </div>
      )}
      {check.confidence === null ? null : (
        <div className={styles.figure}>
          <dt>{t("vehicle:check.confidence")}</dt>
          <dd className={styles.value}>{format.number(check.confidence, 2)}</dd>
        </div>
      )}
    </dl>
  )
}
