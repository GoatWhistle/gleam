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

export interface SpeechOutput {
  readonly available: boolean
  readonly speaking: boolean
  readonly toggle: () => void
}

export function useSpeechOutput(text: string, lang: string | null): SpeechOutput {
  const voices = useVoices()
  const voice = lang === null ? undefined : pickVoice(voices, lang)
  const [speaking, setSpeaking] = useState(false)
  const current = useRef<SpeechSynthesisUtterance | null>(null)
  useEffect(
    () => () => {
      if (current.current !== null) synthesis()?.cancel()
      current.current = null
    },
    [],
  )
  const toggle = useCallback(() => {
    const engine = synthesis()
    if (engine === undefined || voice === undefined) return
    const wasSpeaking = current.current !== null
    current.current = null
    engine.cancel()
    if (wasSpeaking) {
      setSpeaking(false)
      return
    }
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.voice = voice
    utterance.lang = voice.lang
    const finish = () => {
      if (current.current !== utterance) return
      current.current = null
      setSpeaking(false)
    }
    utterance.onend = finish
    utterance.onerror = finish
    current.current = utterance
    setSpeaking(true)
    engine.speak(utterance)
  }, [text, voice])
  return { available: voice !== undefined && text.trim() !== "", speaking, toggle }
}
