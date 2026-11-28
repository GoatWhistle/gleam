export type Finish = (failed: boolean) => void

export type Play = (finish: Finish) => () => void

let playing: Playback | null = null

export class Playback {
  private halt: () => void = () => undefined
  private done = false
  private readonly onEnd: Finish

  constructor(onEnd: Finish) {
    this.onEnd = onEnd
  }

  start(play: Play): void {
    playing?.stop()
    playing = this
    this.halt = play((failed) => this.finish(failed))
  }

  stop(): void {
    this.finish(false)
  }

  private finish(failed: boolean): void {
    if (this.done) return
    this.done = true
    this.halt()
    if (playing === this) playing = null
    this.onEnd(failed)
  }
}

export function browserPlay(
  engine: SpeechSynthesis,
  parts: readonly string[],
  voice: SpeechSynthesisVoice | undefined,
  lang: string | null,
): Play {
  return (finish) => {
    engine.cancel()
    parts.forEach((part, index) => {
      const utterance = new SpeechSynthesisUtterance(part)
      if (voice !== undefined) utterance.voice = voice
      if (lang !== null) utterance.lang = lang
      utterance.onerror = () => finish(false)
      if (index === parts.length - 1) utterance.onend = () => finish(false)
      engine.speak(utterance)
    })
    engine.resume()
    return () => engine.cancel()
  }
}

export function serverPlay(parts: readonly string[], load: (part: string) => Promise<Blob>): Play {
  return (finish) => {
    const audio = new Audio()
    let stopped = false
    let url: string | null = null
    const release = () => {
      if (url !== null) URL.revokeObjectURL(url)
      url = null
    }
    const fetchAt = (index: number): Promise<Blob> | null => {
      const part = parts[index]
      if (part === undefined) return null
      const pending = load(part)
      pending.catch(() => undefined)
      return pending
    }
    const playAt = async (index: number, pending: Promise<Blob>): Promise<void> => {
      const blob = await pending
      if (stopped) return
      const next = fetchAt(index + 1)
      release()
      url = URL.createObjectURL(blob)
      audio.src = url
      const ended = new Promise<void>((resolve, reject) => {
        audio.onended = () => resolve()
        audio.onerror = () => reject(new Error("Audio playback failed"))
      })
      await audio.play()
      await ended
      if (stopped) return
      if (next === null) finish(false)
      else await playAt(index + 1, next)
    }
    const first = fetchAt(0)
    if (first === null) finish(false)
    else
      playAt(0, first).catch(() => {
        if (!stopped) finish(true)
      })
    return () => {
      stopped = true
      audio.pause()
      release()
    }
  }
}
