import { CheckStatus, type CheckSummary } from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { RadioCards } from "@/shared/ui"
import styles from "./check-picker.module.css"

interface CheckPickerProps {
  readonly checks: readonly CheckSummary[]
  readonly selected: string
  readonly onSelect: (sessionId: string) => void
}

export function CheckPicker({ checks, selected, onSelect }: CheckPickerProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const latest = checks.at(-1)?.session_id
  const ordered = [...checks].reverse()
  return (
    <RadioCards
      label={t("workspace:picker.label")}
      value={selected}
      onChange={onSelect}
      options={ordered.map((check) => ({
        value: check.session_id,
        content: (
          <>
            <span className={styles.top}>
              <time dateTime={check.checked_at} className={styles.date}>
                {format.day(check.checked_at)}
              </time>
              {check.session_id === latest ? (
                <span className={styles.latest}>{t("workspace:picker.latest")}</span>
              ) : null}
            </span>
            <span className={styles.session}>{check.session_id}</span>
            <CheckStatus check={check} />
          </>
        ),
      }))}
    />
  )
}
