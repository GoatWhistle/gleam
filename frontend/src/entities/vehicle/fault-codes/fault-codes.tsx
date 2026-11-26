import { useTranslation } from "@/shared/i18n"
import { Icon } from "@/shared/ui"
import styles from "./fault-codes.module.css"

interface FaultCodesProps {
  readonly codes: readonly string[]
}

export function FaultCodes({ codes }: FaultCodesProps) {
  const { t } = useTranslation()
  if (!codes.length) return null
  return (
    <ul className={styles.codes} aria-label={t("home:codes")}>
      {codes.map((code) => (
        <li key={code}>
          <Icon name="code" size="sm" />
          {code}
        </li>
      ))}
    </ul>
  )
}
