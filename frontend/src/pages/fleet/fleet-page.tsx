import { Fleet } from "@/features/fleet"
import { useDocumentTitle, useTranslation } from "@/shared/i18n"
import { PageHeader } from "@/shared/ui"
import styles from "./fleet-page.module.css"

export function FleetPage() {
  const { t } = useTranslation()
  useDocumentTitle(t("fleet:title"))
  return (
    <div className={styles.page}>
      <PageHeader title={t("fleet:title")} description={t("fleet:description")} />
      <Fleet />
    </div>
  )
}
