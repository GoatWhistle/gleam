import { FLEET_VEHICLE_PARAM } from "@/entities/vehicle"
import { useSearchLayer } from "@/shared/hooks"

export function useFleetSelection() {
  const layer = useSearchLayer(FLEET_VEHICLE_PARAM)
  return { requested: layer.value, clear: layer.close }
}
