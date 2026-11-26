import { useLocale, useTranslation } from "@/shared/i18n"
import { transitionPreference } from "@/shared/motion"
import { Button } from "@/shared/ui"
import styles from "./locale-switch.module.css"

export function LocaleSwitch() {
  const { t } = useTranslation()
  const { locale, setLocale } = useLocale()
  const next = locale === "ru" ? "en" : "ru"
  const label = t(`common:language.${next}`)
  return (
    <Button
      variant="ghost"
      className={styles.switch}
      aria-label={label}
      title={label}
      onClick={(event) =>
        transitionPreference("locale", event.currentTarget, event.detail > 0, () => setLocale(next))
      }
    >
      {t(`common:language.short.${next}`)}
    </Button>
  )
}
