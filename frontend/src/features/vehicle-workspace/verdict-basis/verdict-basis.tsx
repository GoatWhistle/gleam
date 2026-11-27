import { type Diagnosis, OUTCOME_KIND, QUALITY_LABEL, RECHECK_CONFIDENCE } from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { DataText, Disclosure, NoValue, StatusBadge } from "@/shared/ui"
import styles from "./verdict-basis.module.css"

interface VerdictBasisProps {
  readonly diagnosis: Diagnosis
}

export function VerdictBasis({ diagnosis }: VerdictBasisProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const failed = OUTCOME_KIND[diagnosis.verdict.outcome] === "no_data"
  const figure = (value: number | null) => (value === null ? <NoValue /> : format.number(value, 2))
  return (
    <>
      {failed || diagnosis.description.trim() === "" ? null : (
        <figure className={styles.quote}>
          <blockquote>
            <DataText as="p">{diagnosis.description}</DataText>
          </blockquote>
          <figcaption className={styles.caption}>
            {t("workspace:verdict.modelText")}
            {diagnosis.instruction_in_data ? (
              <span title={t("workspace:verdict.dataCommandHint")}>
                <StatusBadge tone="warning" icon="alert">
                  {t("workspace:verdict.dataCommand")}
                </StatusBadge>
                <span className="visually-hidden">{t("workspace:verdict.dataCommandHint")}</span>
              </span>
            ) : null}
          </figcaption>
        </figure>
      )}
      <Disclosure summary={t("workspace:verdict.basis")} icon="info">
        <dl className={styles.basis}>
          <div>
            <dt className={styles.term}>{t("workspace:basis.session")}</dt>
            <dd className={styles.mono}>{diagnosis.session_id}</dd>
          </div>
          <div>
            <dt className={styles.term}>{t("workspace:basis.recorded")}</dt>
            <dd>{format.dateTime(diagnosis.checked_at)}</dd>
          </div>
          <div>
            <dt className={styles.term}>{t("workspace:basis.quality")}</dt>
            <dd>{t(QUALITY_LABEL[diagnosis.signal_quality])}</dd>
          </div>
          <div>
            <dt className={styles.term}>{t("workspace:verdict.score")}</dt>
            <dd className={styles.mono}>{figure(diagnosis.anomaly_score)}</dd>
          </div>
          <div>
            <dt className={styles.term}>{t("workspace:verdict.confidence")}</dt>
            <dd className={styles.mono}>{figure(diagnosis.confidence)}</dd>
          </div>
          <div>
            <dt className={styles.term}>{t("workspace:basis.model")}</dt>
            <dd className={styles.mono}>{diagnosis.model_version}</dd>
          </div>
        </dl>
        <p className={styles.rule}>
          {t("workspace:basis.rule", { threshold: format.number(RECHECK_CONFIDENCE, 2) })}
        </p>
      </Disclosure>
    </>
  )
}
