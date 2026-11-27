import { useEffect, useState } from "react"
import { motionMs } from "../motion"

const SECOND_MS = 1000

export function useElapsedSeconds(since: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const tick = motionMs("--delay-clock")
    if (tick <= 0) return
    const timer = window.setInterval(() => setNow(Date.now()), tick)
    return () => window.clearInterval(timer)
  }, [])
  return Math.max(0, Math.floor((now - since) / SECOND_MS))
}
