import { useParams } from "react-router"
import { VehicleWorkspace } from "@/features/vehicle-workspace"
import { useDocumentTitle, useTranslation } from "@/shared/i18n"

export function VehiclePage() {
  const { vehicleId = "" } = useParams()
  const { t } = useTranslation()
  useDocumentTitle(t("vehicle:panels.chat"))
  return <VehicleWorkspace key={vehicleId} id={vehicleId} />
}
