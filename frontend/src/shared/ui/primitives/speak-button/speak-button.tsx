import { useEffect, useRef, useState } from "react"
import { useSpeechOutput } from "../../../hooks/use-speech-output"
import { useTranslation } from "../../../i18n"
import { Icon } from "../icon/icon"
import styles from "./speak-button.module.css"

export interface SpeakButtonProps {
  readonly text: string
  readonly lang: string | null
  readonly fallback?: string | null
  readonly autoPlay?: (() => boolean) | undefined
}

export function SpeakButton({ text, lang, fallback = null, autoPlay }: SpeakButtonProps) {
  const { t } = useTranslation()
  const speech = useSpeechOutput(text, lang, fallback)
  const [noVoice, setNoVoice] = useState(false)
  const started = useRef(false)
  const { available, missing, toggle } = speech
  useEffect(() => {
    if (autoPlay === undefined || started.current || !available || missing) return
    if (!autoPlay()) return
    started.current = true
    toggle()
  }, [autoPlay, available, missing, toggle])
  if (!speech.available) return null
  const name = t(speech.speaking ? "common:action.stopSpeaking" : "common:action.speak")
  return (
    <span className={styles.speech}>
      <button
        type="button"
        className={styles.speak}
        aria-label={name}
        title={name}
        aria-pressed={speech.speaking}
        onClick={() => {
          if (speech.missing) setNoVoice(true)
          else speech.toggle()
        }}
      >
        <Icon name={speech.speaking ? "stop" : "speak"} />
      </button>
      {noVoice || speech.failed ? (
        <span className={styles.notice} role="status">
          {t(noVoice ? "common:action.noVoice" : "common:action.speechFailed")}
        </span>
      ) : null}
    </span>
  )
}
