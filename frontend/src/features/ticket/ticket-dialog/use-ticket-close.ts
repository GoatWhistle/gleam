import { useCallback, useRef } from "react"
import { useLocation, useNavigate } from "react-router"

function cameFromApp(): boolean {
  const state: unknown = window.history.state
  return typeof state === "object" && state !== null && "idx" in state && Number(state.idx) > 0
}

export function useTicketClose(vehicleId: string): () => void {
  const navigate = useNavigate()
  const { search, key } = useLocation()
  const closedAt = useRef<string | null>(null)
  return useCallback(() => {
    if (closedAt.current === key) return
    closedAt.current = key
    if (cameFromApp()) {
      navigate(-1)
      return
    }
    navigate(`/vehicles/${encodeURIComponent(vehicleId)}${search}`, {
      replace: true,
      viewTransition: true,
    })
  }, [navigate, vehicleId, search, key])
}
