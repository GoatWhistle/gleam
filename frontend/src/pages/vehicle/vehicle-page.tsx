import { useMatch, useParams } from "react-router"
import { InspectionLink } from "@/features/inspection-link"
import { VehicleWorkspace, type WorkspacePanel } from "@/features/vehicle-workspace"
import { useDocumentTitle, useTranslation } from "@/shared/i18n"

export function VehiclePage() {
  const { vehicleId = "" } = useParams()
  const { t } = useTranslation()
  const route = useMatch("/vehicles/:vehicleId/:panel")
  const diagnosticRoute = useMatch("/diagnostics/:panel")
  const section = route?.params.panel ?? diagnosticRoute?.params.panel
  const panel: WorkspacePanel = section === "scanner" || section === "order" ? section : "chat"
  useDocumentTitle(t(`vehicle:panels.${panel}`))
  return (
    <VehicleWorkspace
      key={vehicleId}
      id={vehicleId}
      panel={panel}
      inspection={vehicleId ? null : <InspectionLink to="/inspection" />}
    />
  )
}
