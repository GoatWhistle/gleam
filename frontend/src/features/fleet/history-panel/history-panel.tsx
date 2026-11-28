import { type Vehicle, vehicleHref } from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { Swap, useLatched } from "@/shared/motion"
import { ButtonLink, Card, Dialog, ScrollArea } from "@/shared/ui"
import { VehicleHistory } from "../vehicle-history/vehicle-history"
import styles from "./history-panel.module.css"

interface HistoryPanelProps {
  readonly vehicle: Vehicle | undefined
  readonly docked: boolean
  readonly onClose: () => void
}

function OpenVehicle({ vehicle }: { readonly vehicle: Vehicle }) {
  const { t } = useTranslation()
  return (
    <ButtonLink to={vehicleHref(vehicle.vehicle_id)} icon="chat" className={styles.open}>
      {t("fleet:history.open")}
    </ButtonLink>
  )
}

function SheetHistory({ vehicle, onClose }: Omit<HistoryPanelProps, "docked">) {
  const open = vehicle !== undefined
  const shown = useLatched(vehicle, open)
  return (
    <Dialog
      open={open}
      layout="side"
      onClose={onClose}
      title={shown?.garage_no ?? ""}
      footer={shown === undefined ? undefined : <OpenVehicle vehicle={shown} />}
    >
      {shown === undefined ? null : <VehicleHistory vehicle={shown} />}
    </Dialog>
  )
}

export function HistoryPanel({ vehicle, docked, onClose }: HistoryPanelProps) {
  const { t } = useTranslation()
  if (!docked) return <SheetHistory vehicle={vehicle} onClose={onClose} />
  if (vehicle === undefined) return null
  return (
    <aside className={styles.panel} aria-label={t("fleet:history.label")}>
      <ScrollArea className={styles.scroller}>
        <Swap swapKey={vehicle.vehicle_id} as="div">
          <Card title={vehicle.garage_no}>
            <VehicleHistory vehicle={vehicle} />
            <OpenVehicle vehicle={vehicle} />
          </Card>
        </Swap>
      </ScrollArea>
    </aside>
  )
}
