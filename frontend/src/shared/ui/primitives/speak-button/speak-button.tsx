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
  if (!speech.available) return null
  return (
    <Button
      variant="ghost"
      size="compact"
      icon={speech.speaking ? "stop" : "speak"}
      aria-pressed={speech.speaking}
      onClick={speech.toggle}
    >
      <Swap swapKey={speech.speaking ? "speaking" : "idle"}>
        <span>{t(speech.speaking ? "common:action.stopSpeaking" : "common:action.speak")}</span>
      </Swap>
    </Button>
  )
}
