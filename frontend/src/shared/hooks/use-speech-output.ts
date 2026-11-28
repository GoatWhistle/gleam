import { useCallback, useContext, useEffect, useRef, useState } from "react"
import { ServerVoiceContext } from "./server-voice"
import { browserPlay, type Play, Playback, serverPlay } from "./speech-playback"

function synthesis(): SpeechSynthesis | undefined {
  return "speechSynthesis" in window && "SpeechSynthesisUtterance" in window
    ? window.speechSynthesis
    : undefined
}

function primaryTag(lang: string): string {
  return lang.toLowerCase().replace("_", "-").split("-")[0] ?? ""
}

export function pickVoice(
  voices: readonly SpeechSynthesisVoice[],
  lang: string,
): SpeechSynthesisVoice | undefined {
  const wanted = primaryTag(lang)
  const matching = voices.filter((voice) => primaryTag(voice.lang) === wanted)
  return matching.find((voice) => voice.localService) ?? matching[0]
}

function useVoices(): readonly SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<readonly SpeechSynthesisVoice[]>(
    () => synthesis()?.getVoices() ?? [],
  )
  useEffect(() => {
    const engine = synthesis()
    if (engine === undefined) return
    const update = () => setVoices(engine.getVoices())
    update()
    engine.addEventListener("voiceschanged", update)
    return () => engine.removeEventListener("voiceschanged", update)
  }, [])
  return voices
}

const CHUNK_LENGTH = 200

export function speechChunks(text: string): string[] {
  const chunks: string[] = []
  for (const sentence of text.split(/(?<=[.!?])\s+/u)) {
    const part = sentence.trim()
    if (part === "") continue
    const last = chunks.at(-1)
    if (last !== undefined && last.length + part.length < CHUNK_LENGTH)
      chunks[chunks.length - 1] = `${last} ${part}`
    else chunks.push(part)
  }
  return chunks
}

export interface SpeechOutput {
  readonly available: boolean
  readonly missing: boolean
  readonly speaking: boolean
  readonly failed: boolean
  readonly toggle: () => void
}

type Route =
  | { readonly kind: "server"; readonly language: string }
  | {
      readonly kind: "browser"
      readonly voice: SpeechSynthesisVoice | undefined
      readonly lang: string | null
    }

function route(
  served: readonly string[],
  voices: readonly SpeechSynthesisVoice[],
  candidates: readonly (string | null)[],
): Route {
  for (const candidate of candidates) {
    if (candidate === null) continue
    const language = served.find((code) => primaryTag(code) === primaryTag(candidate))
    if (language !== undefined) return { kind: "server", language }
    const voice = pickVoice(voices, candidate)
    if (voice !== undefined) return { kind: "browser", voice, lang: voice.lang }
  }
  return {
    kind: "browser",
    voice: undefined,
    lang: candidates.find((item) => item !== null) ?? null,
  }
}

export function useSpeechOutput(
  text: string,
  lang: string | null,
  fallback: string | null = null,
): SpeechOutput {
  const server = useContext(ServerVoiceContext)
  const voices = useVoices()
  const engine = synthesis()
  const target = route(server?.languages ?? [], voices, [lang, fallback])
  const [speaking, setSpeaking] = useState(false)
  const [failed, setFailed] = useState(false)
  const current = useRef<Playback | null>(null)
  useEffect(() => () => current.current?.stop(), [])
  const missing =
    target.kind === "browser" &&
    target.voice === undefined &&
    (voices.length > 0 || target.lang === null)
  const available = text.trim() !== "" && (target.kind === "server" || engine !== undefined)
  const toggle = useCallback(() => {
    const active = current.current
    if (active !== null) {
      active.stop()
      return
    }
    if (!available || missing) return
    const parts = speechChunks(text)
    let play: Play | null = null
    if (target.kind === "server" && server !== null)
      play = serverPlay(parts, (part) => server.load(part, target.language))
    else if (target.kind === "browser" && engine !== undefined)
      play = browserPlay(engine, parts, target.voice, target.lang)
    if (play === null) return
    const playback = new Playback((failure) => {
      if (current.current !== playback) return
      current.current = null
      setSpeaking(false)
      setFailed(failure)
    })
    current.current = playback
    setFailed(false)
    setSpeaking(true)
    playback.start(play)
  }, [text, target, server, engine, available, missing])
  return { available, missing, speaking, failed, toggle }
}
