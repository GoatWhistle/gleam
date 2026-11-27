import { useCallback, useEffect, useRef, useState } from "react"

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
  readonly toggle: () => void
}

export function useSpeechOutput(
  text: string,
  lang: string | null,
  fallback: string | null = null,
): SpeechOutput {
  const voices = useVoices()
  const voice =
    (lang === null ? undefined : pickVoice(voices, lang)) ??
    (fallback === null ? undefined : pickVoice(voices, fallback))
  const spokenLang = voice?.lang ?? lang ?? fallback
  const [speaking, setSpeaking] = useState(false)
  const current = useRef<object | null>(null)
  useEffect(
    () => () => {
      if (current.current !== null) synthesis()?.cancel()
      current.current = null
    },
    [],
  )
  const missing = voice === undefined && (voices.length > 0 || spokenLang === null)
  const toggle = useCallback(() => {
    const engine = synthesis()
    if (engine === undefined || missing) return
    const wasSpeaking = current.current !== null
    current.current = null
    engine.cancel()
    if (wasSpeaking) {
      setSpeaking(false)
      return
    }
    const token = {}
    const finish = () => {
      if (current.current !== token) return
      current.current = null
      setSpeaking(false)
    }
    const parts = speechChunks(text)
    current.current = token
    setSpeaking(true)
    parts.forEach((part, index) => {
      const utterance = new SpeechSynthesisUtterance(part)
      if (voice !== undefined) utterance.voice = voice
      if (spokenLang !== null) utterance.lang = spokenLang
      utterance.onerror = finish
      if (index === parts.length - 1) utterance.onend = finish
      engine.speak(utterance)
    })
    engine.resume()
  }, [text, voice, spokenLang, missing])
  return {
    available: synthesis() !== undefined && text.trim() !== "",
    missing,
    speaking,
    toggle,
  }
}
