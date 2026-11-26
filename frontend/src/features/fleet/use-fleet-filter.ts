import { useState } from "react"
import { type FleetFilter, isFleetFilter } from "./fleet-order"

const STORAGE_KEY = "gleam-fleet-filter"

function readFilter(): FleetFilter {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY)
    return isFleetFilter(stored) ? stored : "all"
  } catch {
    return "all"
  }
}

export function useFleetFilter() {
  const [filter, setFilter] = useState<FleetFilter>(readFilter)
  function update(next: FleetFilter) {
    setFilter(next)
    try {
      sessionStorage.setItem(STORAGE_KEY, next)
    } catch {
      return
    }
  }
  return [filter, update] as const
}
