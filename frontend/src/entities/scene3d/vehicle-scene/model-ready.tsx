import { useEffect } from "react"

export function ModelReady({ onReady }: { readonly onReady: () => void }) {
  useEffect(() => {
    onReady()
  }, [onReady])
  return null
}
