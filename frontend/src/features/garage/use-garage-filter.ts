import { useState } from "react"
import { type GarageFilter, isGarageFilter } from "./garage-filter"

const STORAGE_KEY = "gleam-garage-filter"

function readFilter(): GarageFilter {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY)
    return isGarageFilter(stored) ? stored : "all"
  } catch {
    return "all"
  }
}

export function useGarageFilter() {
  const [filter, setFilter] = useState<GarageFilter>(readFilter)
  function update(next: GarageFilter) {
    setFilter(next)
    try {
      sessionStorage.setItem(STORAGE_KEY, next)
    } catch {
      return
    }
  }
  return [filter, update] as const
}
