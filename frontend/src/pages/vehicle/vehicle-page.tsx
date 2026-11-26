import { useMatch, useParams } from "react-router"
import { useVehicleOrigin } from "@/entities/vehicle"
import { CheckHistory } from "@/features/check-history"
import { TicketDialog } from "@/features/ticket"
import { VehicleWorkspace, type WorkspacePanel } from "@/features/vehicle-workspace"
import { useDocumentTitle, useTranslation } from "@/shared/i18n"

export function VehiclePage() {
  const { vehicleId = "" } = useParams()
  const { t } = useTranslation()
  const origin = useVehicleOrigin()
  const route = useMatch("/vehicles/:vehicleId/:panel")
  const section = route?.params.panel
  const panel: WorkspacePanel = section === "checks" ? "checks" : "chat"
  useDocumentTitle(section === "order" ? t("ticket:title") : t(`workspace:tabs.${panel}`))
  return (
    <VehicleWorkspace
      key={vehicleId}
      id={vehicleId}
      origin={origin}
      panel={panel}
      history={<CheckHistory vehicleId={vehicleId} />}
      layer={<TicketDialog vehicleId={vehicleId} open={section === "order"} />}
    />
  )
}
