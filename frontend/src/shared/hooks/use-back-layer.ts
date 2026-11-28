import { useEffect, useId, useState } from "react"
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
  const current = value === null ? null : `${owner}${keyOf(value)}`
  const shown = current !== null && layer.value === current ? value : null
  const stale = layer.value?.startsWith(owner) === true && layer.value !== current
  const { drop } = layer
  useEffect(() => {
    if (stale) drop()
  }, [stale, drop])
  return {
    value: shown,
    open: (next) => {
      setValue(next)
      layer.open(`${owner}${keyOf(next)}`)
    },
    close: () => {
      setValue(null)
      layer.close()
    },
  }
}
