import { useFormatters, useTranslation } from "@/shared/i18n"
import { ANOMALY_SCORE_LINE, RECHECK_CONFIDENCE } from "../verdict"
import styles from "./figures-legend.module.css"

export function FiguresLegend() {
  const { t } = useTranslation()
  const format = useFormatters()
  return (
    <dl className={styles.legend}>
      <div className={styles.item}>
        <dt className={styles.term}>{t("vehicle:check.score")}</dt>
        <dd>{t("vehicle:check.scoreHint", { threshold: format.number(ANOMALY_SCORE_LINE, 2) })}</dd>
      </div>
      <div className={styles.item}>
        <dt className={styles.term}>{t("vehicle:check.confidence")}</dt>
        <dd>
          {t("vehicle:check.confidenceHint", {
            threshold: format.number(RECHECK_CONFIDENCE, 2),
          })}
        </dd>
      </div>
    </dl>
  )
}
