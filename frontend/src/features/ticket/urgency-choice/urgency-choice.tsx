import {
  type TicketDraft,
  URGENCY_ICON,
  URGENCY_LABEL,
  URGENCY_LEVELS,
  URGENCY_MEANING,
  URGENCY_TONE,
  type Urgency,
  UrgencyBasis,
} from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { Banner, RadioCards, StatusBadge } from "@/shared/ui"
import styles from "./urgency-choice.module.css"

interface UrgencyChoiceProps {
  readonly draft: TicketDraft
  readonly value: Urgency
  readonly onChange: (value: Urgency) => void
}

export function UrgencyChoice({ draft, value, onChange }: UrgencyChoiceProps) {
  const { t } = useTranslation()
  const suggested = t(URGENCY_LABEL[draft.urgency])
  return (
    <div className={styles.choice}>
      <RadioCards
        label={t("ticket:urgencyChoice")}
        layout="grid"
        value={value}
        onChange={onChange}
        options={URGENCY_LEVELS.map((level) => ({
          value: level,
          content: (
            <>
              <StatusBadge tone={URGENCY_TONE[level]} icon={URGENCY_ICON[level]}>
                {t(URGENCY_LABEL[level])}
              </StatusBadge>
              <span className={styles.meaning}>{t(URGENCY_MEANING[level])}</span>
              {level === draft.urgency ? (
                <StatusBadge tone="agent" icon="hypothesis">
                  {t("ticket:suggested")}
                </StatusBadge>
              ) : null}
            </>
          ),
        }))}
      />
      {value === draft.urgency ? null : (
        <Banner tone="info" icon="info" live>
          <p>{t("ticket:urgencyChanged", { suggested, chosen: t(URGENCY_LABEL[value]) })}</p>
        </Banner>
      )}
      <UrgencyBasis reasons={draft.urgency_reasons} label={t("ticket:reasons")} />
    </div>
  )
}
