import { clsx } from "clsx"
import type { ReactNode } from "react"
import { DATA_LANGUAGE, useLocale, useTranslation } from "../../../i18n"
import styles from "./data-text.module.css"

export interface DataTextProps {
  readonly as?: "span" | "p" | "div" | "blockquote"
  readonly tagged?: boolean
  readonly className?: string | undefined
  readonly children: ReactNode
}

export function DataText({ as: Tag = "span", tagged = true, className, children }: DataTextProps) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const foreign = tagged && locale !== DATA_LANGUAGE
  return (
    <Tag lang={DATA_LANGUAGE} className={clsx(styles.text, className)}>
      {children}
      {foreign ? (
        <span lang={locale} className={styles.tag} title={t("common:data.language")}>
          <span aria-hidden="true">{t("common:data.short")}</span>
          <span className="visually-hidden">{t("common:data.language")}</span>
        </span>
      ) : null}
    </Tag>
  )
}
