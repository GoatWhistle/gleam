import { useMatch, useParams } from "react-router"
import { useVehicleOrigin } from "@/entities/vehicle"
import { TicketDialog } from "@/features/ticket"
import { VehicleWorkspace } from "@/features/vehicle-workspace"
import { useDocumentTitle, useTranslation } from "@/shared/i18n"

export function VehiclePage() {
  const { vehicleId = "" } = useParams()
  const { t } = useTranslation()
  const origin = useVehicleOrigin()
  const ordering = useMatch("/vehicles/:vehicleId/order") !== null
  useDocumentTitle(ordering ? t("ticket:title") : t("workspace:page"))
  return (
    <VehicleWorkspace
      key={vehicleId}
      id={vehicleId}
      origin={origin}
      layer={<TicketDialog vehicleId={vehicleId} open={ordering} />}
    />
  )
}
