import { useCallback } from "react"
import { useLocation, useNavigate, useSearchParams } from "react-router"

export interface SearchLayer {
  readonly value: string | null
  readonly open: (value?: string) => void
  readonly close: () => void
}

function layerOf(state: unknown): unknown {
  return typeof state === "object" && state !== null && "layer" in state ? state.layer : null
}

export function useSearchLayer(name: string): SearchLayer {
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const pushed = layerOf(state) === name
  const open = useCallback(
    (value = "1") => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          next.set(name, value)
          return next
        },
        { preventScrollReset: true, replace: pushed, state: { layer: name } },
      )
    },
    [name, pushed, setParams],
  )
  const close = useCallback(() => {
    if (pushed) {
      navigate(-1)
      return
    }
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete(name)
        return next
      },
      { preventScrollReset: true, replace: true },
    )
  }, [name, pushed, navigate, setParams])
  return { value: params.get(name), open, close }
}
