import { useMatch, useParams } from "react-router"
import { VehicleWorkspace, type WorkspacePanel } from "@/features/vehicle-workspace"
import { useDocumentTitle, useTranslation } from "@/shared/i18n"

export function VehiclePage() {
  const { vehicleId = "" } = useParams()
  const { t } = useTranslation()
  const route = useMatch("/vehicles/:vehicleId/:panel")
  const panel: WorkspacePanel = route?.params.panel === "order" ? "order" : "chat"
  useDocumentTitle(t(`vehicle:panels.${panel}`))
  return <VehicleWorkspace key={vehicleId} id={vehicleId} panel={panel} />
}
