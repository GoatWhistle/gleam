import { useState } from "react"
import { useSpeechOutput } from "../../../hooks/use-speech-output"
import { useTranslation } from "../../../i18n"
import { Swap } from "../../../motion"
import { Button } from "../button/button"

export interface SpeakButtonProps {
  readonly text: string
  readonly lang: string | null
  readonly fallback?: string | null
}

export function SpeakButton({ text, lang, fallback = null }: SpeakButtonProps) {
  const { t } = useTranslation()
  const speech = useSpeechOutput(text, lang, fallback)
  const [noVoice, setNoVoice] = useState(false)
  if (!speech.available) return null
  const state = noVoice ? "missing" : speech.speaking ? "speaking" : "idle"
  return (
    <Button
      variant="ghost"
      size="compact"
      icon={noVoice ? "alert" : speech.speaking ? "stop" : "speak"}
      aria-pressed={speech.speaking}
      onClick={() => {
        if (speech.missing) setNoVoice(true)
        else speech.toggle()
      }}
    >
      <Swap swapKey={state}>
        <span aria-live="polite">
          {t(
            noVoice
              ? "common:action.noVoice"
              : speech.speaking
                ? "common:action.stopSpeaking"
                : "common:action.speak",
          )}
        </span>
      </Swap>
    </Button>
  )
}
