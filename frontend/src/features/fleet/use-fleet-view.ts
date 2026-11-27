import { useSearchParams } from "react-router"

export const VIEW_PARAM = "view"

export type FleetView = "queue" | "analytics"

export const ANALYTICS_SEARCH = `?${new URLSearchParams({ [VIEW_PARAM]: "analytics" })}`

export function useFleetView(): FleetView {
  const [params] = useSearchParams()
  return params.get(VIEW_PARAM) === "analytics" ? "analytics" : "queue"
}
