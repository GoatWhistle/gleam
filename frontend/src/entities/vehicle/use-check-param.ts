import { useSearchParams } from "react-router"
import type { CheckSummary } from "./vehicle.types"

export const CHECK_PARAM = "check"

export function checkSearch(sessionId: string | null | undefined): string {
  return sessionId ? `?${new URLSearchParams({ [CHECK_PARAM]: sessionId })}` : ""
}

export function useSelectedCheck(checks: readonly CheckSummary[] | undefined) {
  const [params, setParams] = useSearchParams()
  const requested = params.get(CHECK_PARAM)
  const selected =
    checks?.find((check) => check.session_id === requested) ?? checks?.at(-1) ?? undefined
  function select(sessionId: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set(CHECK_PARAM, sessionId)
        return next
      },
      { replace: true },
    )
  }
  return { selected, select }
}
