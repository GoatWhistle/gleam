import type { ReactNode } from "react"
import {
  type Diagnosis,
  OUTCOME_KIND,
  RECHECK_CONFIDENCE,
  URGENCY_LABEL,
  UrgencySummary,
} from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { Disclosure, MonoText } from "@/shared/ui"
import { VerdictMetrics } from "../verdict-metrics/verdict-metrics"
import styles from "./verdict-basis.module.css"

interface VerdictBasisProps {
  readonly diagnosis: Diagnosis
  readonly trailing?: ReactNode
}

export function VerdictBasis({ diagnosis, trailing }: VerdictBasisProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const { risk, risk_reasons: riskReasons, outcome } = diagnosis.verdict
  return (
    <Disclosure summary={t("workspace:verdict.basis")} icon="info" trailing={trailing}>
      <div className={styles.details}>
        <dl className={styles.basis}>
          <div>
            <dt className={styles.term}>{t("workspace:verdict.session")}</dt>
            <dd>
              <MonoText>{diagnosis.session_id}</MonoText>
            </dd>
          </div>
          {diagnosis.anomaly_type === null ? null : (
            <div>
              <dt className={styles.term}>{t("workspace:verdict.code")}</dt>
              <dd>
                <MonoText>{diagnosis.anomaly_type}</MonoText>
              </dd>
            </div>
          )}
          <div>
            <dt className={styles.term}>{t("workspace:basis.recorded")}</dt>
            <dd>{format.dateTime(diagnosis.checked_at)}</dd>
          </div>
          <div>
            <dt className={styles.term}>{t("workspace:basis.model")}</dt>
            <dd>
              <MonoText>{diagnosis.model_version}</MonoText>
            </dd>
          </div>
        </dl>
        {OUTCOME_KIND[outcome] === "finding" ? <VerdictMetrics diagnosis={diagnosis} /> : null}
        {risk === null || risk === undefined ? null : (
          <UrgencySummary
            level={risk}
            reasons={riskReasons}
            title={t("workspace:verdict.risk", { level: t(URGENCY_LABEL[risk]) })}
            reasonsLabel={t("workspace:verdict.riskBasis")}
          />
        )}
        <p className={styles.rule}>
          {t("workspace:basis.rule", { threshold: format.number(RECHECK_CONFIDENCE, 2) })}
        </p>
      </div>
    </Disclosure>
  )
}
