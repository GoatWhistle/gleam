import { type Diagnosis, QUALITY_LABEL, RECHECK_CONFIDENCE } from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { Icon, type IconName, Meter } from "@/shared/ui"
import styles from "./verdict-metrics.module.css"

const QUALITY_ICON: Readonly<Record<Diagnosis["signal_quality"], IconName>> = {
  good: "success",
  warning: "noise",
  bad: "failed",
}

interface VerdictMetricsProps {
  readonly diagnosis: Diagnosis
}

export function VerdictMetrics({ diagnosis }: VerdictMetricsProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const threshold = format.number(RECHECK_CONFIDENCE, 2)
  const lowConfidence = diagnosis.confidence !== null && diagnosis.confidence < RECHECK_CONFIDENCE
  return (
    <div className={styles.metrics}>
      {diagnosis.anomaly_score === null ? null : (
        <Meter
          label={t("workspace:verdict.score")}
          value={diagnosis.anomaly_score}
          valueText={format.number(diagnosis.anomaly_score, 2)}
          tone={diagnosis.status === "anomaly" ? "warning" : "neutral"}
        />
      )}
      {diagnosis.confidence === null ? null : (
        <Meter
          label={t("workspace:verdict.confidence")}
          value={diagnosis.confidence}
          valueText={format.number(diagnosis.confidence, 2)}
          tone={lowConfidence ? "danger" : "neutral"}
          mark={{
            value: RECHECK_CONFIDENCE,
            label: t("workspace:verdict.threshold", { threshold }),
          }}
        />
      )}
      {diagnosis.verdict.warnings.includes("noisy_recording") ? null : (
        <p className={styles.quality} data-quality={diagnosis.signal_quality}>
          <Icon name={QUALITY_ICON[diagnosis.signal_quality]} size="sm" />
          {t(QUALITY_LABEL[diagnosis.signal_quality])}
        </p>
      )}
    </div>
  )
}
