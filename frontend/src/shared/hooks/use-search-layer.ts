import { useCallback, useRef } from "react"
import { useLocation, useNavigate, useSearchParams } from "react-router"

export interface SearchLayer {
  readonly value: string | null
  readonly open: (value?: string) => void
  readonly close: () => void
  readonly drop: () => void
}

function layerOf(state: unknown): unknown {
  return typeof state === "object" && state !== null && "layer" in state ? state.layer : null
}

export function useSearchLayer(name: string): SearchLayer {
  const [params, setParams] = useSearchParams()
  const { state, key } = useLocation()
  const navigate = useNavigate()
  const closedAt = useRef<string | null>(null)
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
  const drop = useCallback(() => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete(name)
        return next
      },
      { preventScrollReset: true, replace: true },
    )
  }, [name, setParams])
  const close = useCallback(() => {
    if (closedAt.current === key) return
    closedAt.current = key
    if (pushed) navigate(-1)
    else drop()
  }, [key, pushed, navigate, drop])
  return { value: params.get(name), open, close, drop }
}
