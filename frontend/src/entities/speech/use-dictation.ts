import { useCallback, useEffect, useRef, useState } from "react"
import { isApiError } from "@/shared/api"
import { type RecorderError, useVoiceRecorder, type VoiceClip } from "@/shared/hooks"
import { motionMs } from "@/shared/motion"
import { type SpeechLanguage, useSpeechStatus, useTranscription } from "./speech.queries"

export type DictationError = RecorderError | "unavailable" | "network"
export type DictationEnd = VoiceClip["end"]

const SILENCE_SECONDS = 3
const LIMIT_SECONDS = 60

export interface DictationOptions {
  readonly language: SpeechLanguage
  readonly onText: (text: string, end: DictationEnd) => void
}

export interface Dictation {
  readonly supported: boolean
  readonly startedAt: number | null
  readonly transcribing: boolean
  readonly error: DictationError | null
  readonly level: () => number
  readonly start: () => void
  readonly stop: () => void
  readonly cancel: () => void
  readonly dismiss: () => void
}

function failureOf(error: unknown): DictationError {
  if (isApiError(error) && error.kind === "network") return "network"
  if (isApiError(error) && error.status < 500) return "failed"
  return "unavailable"
}

export function useDictation({ language, onText }: DictationOptions): Dictation {
  const status = useSpeechStatus()
  const { mutate } = useTranscription()
  const [transcribing, setTranscribing] = useState(false)
  const [failure, setFailure] = useState<DictationError | null>(null)
  const take = useRef(0)
  const listener = useRef(onText)
  useEffect(() => {
    listener.current = onText
  }, [onText])
  const transcribe = useCallback(
    (clip: VoiceClip) => {
      const current = take.current
      const settled = () => take.current === current
      setTranscribing(true)
      mutate(
        { wav: clip.wav, language },
        {
          onSuccess: (result) => {
            if (!settled()) return
            if (result.text === "") setFailure("silence")
            else listener.current(result.text, clip.end)
          },
          onError: (error) => {
            if (settled()) setFailure(failureOf(error))
          },
          onSettled: () => {
            if (settled()) setTranscribing(false)
          },
        },
      )
    },
    [mutate, language],
  )
  const recorder = useVoiceRecorder({
    silenceSeconds: SILENCE_SECONDS,
    limitSeconds: LIMIT_SECONDS,
    onClip: transcribe,
  })
  const { start: record, cancel: drop, dismiss: forget } = recorder
  const start = useCallback(() => {
    take.current += 1
    setFailure(null)
    record()
  }, [record])
  const cancel = useCallback(() => {
    take.current += 1
    setTranscribing(false)
    drop()
  }, [drop])
  const dismiss = useCallback(() => {
    setFailure(null)
    forget()
  }, [forget])
  const error = recorder.error ?? failure
  useEffect(() => {
    if (error === null) return
    const delay = motionMs("--delay-notice")
    if (delay <= 0) return
    const timer = window.setTimeout(dismiss, delay)
    return () => window.clearTimeout(timer)
  }, [error, dismiss])
  return {
    supported: recorder.supported && status.data?.available === true,
    startedAt: recorder.startedAt,
    transcribing,
    error,
    level: recorder.level,
    start,
    stop: recorder.stop,
    cancel,
    dismiss,
  }
}
