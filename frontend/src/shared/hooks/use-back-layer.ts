import { useId, useState } from "react"
import { useSearchLayer } from "./use-search-layer"

export interface BackLayer<T> {
  readonly value: T | null
  readonly open: (value: T) => void
  readonly close: () => void
}

export function useBackLayer<T>(name: string, keyOf: (value: T) => string): BackLayer<T> {
  const layer = useSearchLayer(name)
  const owner = useId()
  const [value, setValue] = useState<T | null>(null)
  const keyFor = (next: T) => `${owner}${keyOf(next)}`
  const shown = value !== null && layer.value === keyFor(value) ? value : null
  return {
    value: shown,
    open: (next) => {
      setValue(next)
      layer.open(keyFor(next))
    },
    close: () => {
      setValue(null)
      layer.close()
    },
  }
}
