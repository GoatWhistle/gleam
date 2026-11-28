import { useSearchParams } from "react-router"
import { FLEET_VEHICLE_PARAM } from "@/entities/vehicle"

export function useFleetSelection() {
  const [params, setParams] = useSearchParams()
  const requested = params.get(FLEET_VEHICLE_PARAM)
  function clear() {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete(FLEET_VEHICLE_PARAM)
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }
  return { requested, clear }
}
