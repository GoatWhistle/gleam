import { useSearchParams } from "react-router"

export const VEHICLE_PARAM = "vehicle"

export function selectionSearch(vehicleId: string): string {
  return `?${new URLSearchParams({ [VEHICLE_PARAM]: vehicleId })}`
}

export function useFleetSelection() {
  const [params, setParams] = useSearchParams()
  const requested = params.get(VEHICLE_PARAM)
  function clear() {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete(VEHICLE_PARAM)
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }
  return { requested, clear }
}
