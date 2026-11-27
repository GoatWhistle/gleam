import { useRef } from "react"
import { LOCALES, type Locale, useLocale, useTranslation } from "@/shared/i18n"
import { transitionPreference } from "@/shared/motion"
import { MenuSelect } from "@/shared/ui"
import styles from "./locale-switch.module.css"

export function LocaleSwitch() {
  const { t } = useTranslation()
  const { locale, setLocale } = useLocale()
  const anchor = useRef<HTMLSpanElement>(null)
  const choose = (next: Locale) => {
    const trigger = anchor.current
    if (trigger === null) setLocale(next)
    else transitionPreference("locale", trigger, true, () => setLocale(next))
  }
  return (
    <span ref={anchor} className={styles.switch}>
      <MenuSelect
        label={t("common:language.legend")}
        value={locale}
        onChange={choose}
        options={LOCALES.map((value) => ({
          value,
          label: t(`common:language.short.${value}`),
          short: t(`common:language.short.${value}`),
        }))}
      />
    </span>
  )
}
