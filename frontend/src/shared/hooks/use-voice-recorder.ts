import { useCallback, useEffect, useRef, useState } from "react"
import {
  MicrophoneError,
  type MicrophoneErrorCode,
  microphoneSupported,
  openMicrophone,
  Recording,
  type RecordingEnd,
} from "../audio"

export type RecorderError = "denied" | "microphone" | "silence" | "failed"

export interface VoiceClip {
  readonly wav: Blob
  readonly end: RecordingEnd
}

export interface VoiceRecorderOptions {
  readonly silenceSeconds: number
  readonly limitSeconds: number
  readonly onClip: (clip: VoiceClip) => void
}

export interface VoiceRecorder {
  readonly supported: boolean
  readonly startedAt: number | null
  readonly error: RecorderError | null
  readonly level: () => number
  readonly start: () => void
  readonly stop: () => void
  readonly cancel: () => void
  readonly dismiss: () => void
}

const TAIL_SECONDS = 0.6

const MICROPHONE_ERRORS: Readonly<Record<MicrophoneErrorCode, RecorderError>> = {
  denied: "denied",
  missing: "microphone",
  failed: "failed",
}

export function useVoiceRecorder({
  silenceSeconds,
  limitSeconds,
  onClip,
}: VoiceRecorderOptions): VoiceRecorder {
  const [supported] = useState(microphoneSupported)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [error, setError] = useState<RecorderError | null>(null)
  const active = useRef<Recording | null>(null)
  const attempt = useRef(0)
  const listener = useRef(onClip)
  useEffect(() => {
    listener.current = onClip
  }, [onClip])
  const finish = useCallback((recording: Recording, end: RecordingEnd | null) => {
    if (active.current !== recording) return
    active.current = null
    setStartedAt(null)
    void recording.close()
    if (end === null) return
    const wav = recording.clip()
    if (wav === null) setError("silence")
    else listener.current({ wav, end })
  }, [])
  const cancel = useCallback(() => {
    attempt.current += 1
    const recording = active.current
    if (recording !== null) finish(recording, null)
  }, [finish])
  useEffect(() => cancel, [cancel])
  const start = useCallback(() => {
    if (!supported || active.current !== null) return
    attempt.current += 1
    const current = attempt.current
    setError(null)
    openMicrophone().then(
      (microphone) => {
        if (attempt.current !== current) {
          void microphone.close()
          return
        }
        const recording: Recording = new Recording(microphone, {
          silenceSeconds,
          limitSeconds,
          tailSeconds: TAIL_SECONDS,
          onAutoStop: (end) => finish(recording, end),
        })
        recording.onEnded = () => {
          finish(recording, null)
          setError("microphone")
        }
        active.current = recording
        setStartedAt(Date.now())
      },
      (caught: unknown) => {
        if (attempt.current !== current) return
        setError(caught instanceof MicrophoneError ? MICROPHONE_ERRORS[caught.code] : "failed")
      },
    )
  }, [supported, silenceSeconds, limitSeconds, finish])
  const stop = useCallback(() => {
    const recording = active.current
    if (recording !== null) finish(recording, "manual")
  }, [finish])
  const dismiss = useCallback(() => setError(null), [])
  const level = useCallback(() => active.current?.level ?? 0, [])
  return { supported, startedAt, error, level, start, stop, cancel, dismiss }
}
