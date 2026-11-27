import {
  CONFIDENCE_LABEL,
  CONFIDENCE_STEPS,
  CONFIDENCE_TONE,
  confidenceLevel,
  confidenceSteps,
  type Diagnosis,
  OUTCOME_KIND,
  urgencyReasonText,
  verdictReasons,
} from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { DataText, StatusBadge } from "@/shared/ui"
import styles from "./verdict-facts.module.css"

const STEPS = Array.from({ length: CONFIDENCE_STEPS }, (_, index) => index + 1)

function Confidence({ value }: { readonly value: number }) {
  const { t } = useTranslation()
  const level = confidenceLevel(value)
  if (level === null) return null
  const filled = confidenceSteps(value)
  return (
    <p className={styles.sure} data-tone={CONFIDENCE_TONE[level]}>
      <span className={styles.steps} aria-hidden="true">
        {STEPS.map((step) => (
          <span key={step} className={styles.step} data-on={step <= filled || undefined} />
        ))}
      </span>
      <span>{t(CONFIDENCE_LABEL[level])}</span>
    </p>
  )
}

export function VerdictFacts({ diagnosis }: { readonly diagnosis: Diagnosis }) {
  const { t } = useTranslation()
  if (OUTCOME_KIND[diagnosis.verdict.outcome] === "no_data") return null
  const heard = diagnosis.description.trim()
  const reasons = verdictReasons(diagnosis.verdict.risk_reasons).flatMap((reason) => {
    const key = urgencyReasonText(reason)
    return key === null ? [] : [{ reason, text: t(key) }]
  })
  return (
    <div className={styles.facts}>
      {heard === "" ? null : (
        <div className={styles.fact}>
          <p className={styles.term}>{t("workspace:verdict.heard")}</p>
          <DataText as="p" tagged={false}>
            {heard}
          </DataText>
          {diagnosis.instruction_in_data ? (
            <span title={t("workspace:verdict.dataCommandHint")}>
              <StatusBadge tone="warning" icon="alert">
                {t("workspace:verdict.dataCommand")}
              </StatusBadge>
              <span className="visually-hidden">{t("workspace:verdict.dataCommandHint")}</span>
            </span>
          ) : null}
        </div>
      )}
      {reasons.length === 0 ? null : (
        <div className={styles.fact}>
          <p className={styles.term}>{t("workspace:verdict.why")}</p>
          <ul className={styles.reasons}>
            {reasons.map((item) => (
              <li key={item.reason}>{item.text}</li>
            ))}
          </ul>
        </div>
      )}
      {diagnosis.confidence === null ? null : <Confidence value={diagnosis.confidence} />}
    </div>
  )
}
