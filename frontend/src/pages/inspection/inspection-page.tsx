import { useParams } from "react-router"
import { PhotoInspection } from "@/features/photo-inspection"
import { useDocumentTitle, useTranslation } from "@/shared/i18n"
import { ButtonLink, PageHeader } from "@/shared/ui"
import styles from "./inspection-page.module.css"

export function InspectionPage() {
  const { t } = useTranslation()
  const { vehicleId } = useParams()
  useDocumentTitle(t("inspection:title"))
  return (
    <div className={styles.page}>
      <PageHeader
        title={t("inspection:title")}
        actions={
          <ButtonLink
            icon="back"
            variant="ghost"
            to={vehicleId ? `/vehicles/${encodeURIComponent(vehicleId)}` : "/"}
          >
            {vehicleId ? t("inspection:backVehicle") : t("inspection:backGarage")}
          </ButtonLink>
        }
      />
      <PhotoInspection key={vehicleId} />
    </div>
  )
}
