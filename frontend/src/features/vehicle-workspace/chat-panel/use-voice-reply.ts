import { useCallback, useRef, useState } from "react"
import type { Message } from "@/entities/vehicle"

export interface AutoSpeak {
  readonly id: string
  readonly claim: () => boolean
}

export function useVoiceReply(messages: readonly Message[]) {
  const [from, setFrom] = useState<number | null>(null)
  const claimed = useRef<string | null>(null)
  const count = messages.length
  const id =
    from === null ? undefined : messages.slice(from).find((message) => message.role === "gleam")?.id
  const onAsk = useCallback((voice: boolean) => setFrom(voice ? count : null), [count])
  const claim = useCallback(() => {
    if (id === undefined || claimed.current === id) return false
    claimed.current = id
    setFrom(null)
    return true
  }, [id])
  const autoSpeak: AutoSpeak | undefined = id === undefined ? undefined : { id, claim }
  return { onAsk, autoSpeak }
}
