import { useCallback, useEffect, useRef, useState } from "react"

export type SpeechInputError = "denied" | "silence" | "network" | "microphone" | "failed"

interface RecognitionAlternative {
  readonly transcript: string
}

interface RecognitionResult {
  readonly length: number
  readonly [index: number]: RecognitionAlternative | undefined
}

interface RecognitionResultList {
  readonly length: number
  readonly [index: number]: RecognitionResult | undefined
}

export interface RecognitionResultEvent {
  readonly results: RecognitionResultList
}

export interface RecognitionErrorEvent {
  readonly error: string
}

export interface Recognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  onresult: ((event: RecognitionResultEvent) => void) | null
  onerror: ((event: RecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type RecognitionClass = new () => Recognition

interface RecognitionHost {
  readonly SpeechRecognition?: RecognitionClass
  readonly webkitSpeechRecognition?: RecognitionClass
}

const ERRORS: Readonly<Record<string, SpeechInputError>> = {
  "not-allowed": "denied",
  "service-not-allowed": "denied",
  "no-speech": "silence",
  network: "network",
  "audio-capture": "microphone",
}

function recognitionClass(): RecognitionClass | undefined {
  const host = window as unknown as RecognitionHost
  return host.SpeechRecognition ?? host.webkitSpeechRecognition
}

function transcript(results: RecognitionResultList): string {
  const parts: string[] = []
  for (let index = 0; index < results.length; index += 1) {
    const text = results[index]?.[0]?.transcript.trim() ?? ""
    if (text !== "") parts.push(text)
  }
  return parts.join(" ")
}

export interface SpeechInputOptions {
  readonly lang: string
  readonly onText: (text: string) => void
}

export interface SpeechInput {
  readonly supported: boolean
  readonly startedAt: number | null
  readonly error: SpeechInputError | null
  readonly start: () => void
  readonly stop: () => void
  readonly cancel: () => void
  readonly dismiss: () => void
}

export function useSpeechInput({ lang, onText }: SpeechInputOptions): SpeechInput {
  const [supported] = useState(() => recognitionClass() !== undefined)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [error, setError] = useState<SpeechInputError | null>(null)
  const active = useRef<Recognition | null>(null)
  const listener = useRef(onText)
  useEffect(() => {
    listener.current = onText
  }, [onText])
  useEffect(
    () => () => {
      active.current?.abort()
      active.current = null
    },
    [],
  )
  const stop = useCallback(() => active.current?.stop(), [])
  const cancel = useCallback(() => active.current?.abort(), [])
  const dismiss = useCallback(() => setError(null), [])
  const start = useCallback(() => {
    const Speech = recognitionClass()
    if (Speech === undefined || active.current !== null) return
    const recognition = new Speech()
    recognition.lang = lang
    recognition.interimResults = true
    recognition.continuous = false
    recognition.maxAlternatives = 1
    recognition.onresult = (event) => listener.current(transcript(event.results))
    recognition.onerror = (event) => {
      if (event.error !== "aborted") setError(ERRORS[event.error] ?? "failed")
    }
    recognition.onend = () => {
      if (active.current !== recognition) return
      active.current = null
      setStartedAt(null)
    }
    active.current = recognition
    setError(null)
    setStartedAt(Date.now())
    try {
      recognition.start()
    } catch {
      active.current = null
      setStartedAt(null)
      setError("failed")
    }
  }, [lang])
  return { supported, startedAt, error, start, stop, cancel, dismiss }
}
