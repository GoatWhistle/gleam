import { Garage } from "@/features/garage"
import { InspectionLink } from "@/features/inspection-link"
import { useDocumentTitle, useTranslation } from "@/shared/i18n"
import { Card, PageHeader } from "@/shared/ui"
import styles from "./home-page.module.css"

export function HomePage() {
  const { t } = useTranslation()
  useDocumentTitle(null)
  return (
    <div className={styles.page}>
      <PageHeader title={t("home:title")} />
      <div className={styles.panels}>
        <Card variant="plain" className={styles.garage} title={t("home:list")}>
          <Garage />
        </Card>
        <InspectionLink to="/inspection" />
      </div>
    </div>
  )
}
