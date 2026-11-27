import { clsx } from "clsx"
import { useEffect, useRef } from "react"
import { motionMs, useReducedMotion } from "../../../motion"
import styles from "./voice-wave.module.css"

const BARS = 128
const RISE = 0.5
const FALL = 0.14
const FLOOR = 0.14
const BAR_KEYS = Array.from({ length: BARS }, (_, index) => `bar-${index}`)

export interface VoiceWaveProps {
  readonly level: () => number
  readonly active: boolean
  readonly className?: string | undefined
}

function barScale(value: number): string {
  return `scaleY(${FLOOR + (1 - FLOOR) * value})`
}

function pitchOf(bars: readonly HTMLElement[]): number {
  const [first, second] = bars
  return first === undefined || second === undefined ? 0 : second.offsetLeft - first.offsetLeft
}

export function VoiceWave({ level, active, className }: VoiceWaveProps) {
  const trackRef = useRef<HTMLSpanElement>(null)
  const history = useRef<number[]>(Array.from({ length: BARS }, () => 0))
  const reduced = useReducedMotion()
  useEffect(() => {
    const track = trackRef.current
    if (track === null || !active) return
    const bars = [...track.children].filter((child) => child instanceof HTMLElement)
    const values = history.current
    const step = motionMs("--delay-wave-step")
    const pitch = reduced ? 0 : pitchOf(bars)
    let shown = values.at(-1) ?? 0
    let last = performance.now()
    let frame = 0
    const paint = () => {
      bars.forEach((bar, index) => {
        bar.style.transform = barScale(values[index] ?? 0)
      })
    }
    const draw = (now: number) => {
      const target = level()
      shown += (target - shown) * (target > shown ? RISE : FALL)
      if (now - last >= step) {
        last = now
        values.shift()
        values.push(shown)
        paint()
      } else {
        values[values.length - 1] = shown
        const live = bars.at(-1)
        if (live !== undefined) live.style.transform = barScale(shown)
      }
      const phase = Math.min(1, (now - last) / step)
      track.style.transform = `translateX(${(1 - phase) * pitch}px)`
      frame = requestAnimationFrame(draw)
    }
    paint()
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [level, active, reduced])
  return (
    <span className={clsx(styles.wave, className)} data-active={active} aria-hidden="true">
      <span ref={trackRef} className={styles.track}>
        {BAR_KEYS.map((key) => (
          <span key={key} className={styles.bar} />
        ))}
      </span>
    </span>
  )
}
