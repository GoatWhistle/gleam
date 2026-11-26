import { DATA_LANGUAGE, useLocale, useTranslation } from "../../../i18n"
import styles from "./data-tag.module.css"

export function DataTag() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  if (locale === DATA_LANGUAGE) return null
  return (
    <span lang={locale} className={styles.tag} title={t("common:data.language")}>
      <span aria-hidden="true">{t("common:data.short")}</span>
      <span className="visually-hidden">{t("common:data.language")}</span>
    </span>
  )
}
