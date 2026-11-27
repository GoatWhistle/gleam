import type { SpeechInput, SpeechInputError } from "@/shared/hooks"
import { useElapsedSeconds } from "@/shared/hooks"
import { type MessageKey, useFormatters, useTranslation } from "@/shared/i18n"
import { useLatched, usePresence } from "@/shared/motion"
import { Button, Icon } from "@/shared/ui"
import styles from "./voice-input.module.css"

const MINUTE_SECONDS = 60

const ERROR_TEXT: Readonly<Record<SpeechInputError, MessageKey>> = {
  denied: "workspace:voice.error.denied",
  silence: "workspace:voice.error.silence",
  network: "workspace:voice.error.network",
  microphone: "workspace:voice.error.microphone",
  failed: "workspace:voice.error.failed",
}

function RecordingClock({ since }: { readonly since: number }) {
  const { t } = useTranslation()
  const format = useFormatters()
  const elapsed = useElapsedSeconds(since)
  return (
    <span role="timer" aria-label={t("workspace:voice.recording")}>
      {t("workspace:voice.clock", {
        minutes: format.integer(Math.floor(elapsed / MINUTE_SECONDS)),
        seconds: format.padded(elapsed % MINUTE_SECONDS),
      })}
    </span>
  )
}

function RecordingFeedback({ startedAt }: { readonly startedAt: number | null }) {
  const presence = usePresence(startedAt !== null)
  const since = useLatched(startedAt, startedAt !== null)
  if (!presence.mounted || since === null) return null
  return (
    <span
      className={styles.feedback}
      data-state={presence.state}
      onAnimationEnd={presence.onAnimationEnd}
    >
      <span className={styles.indicator} aria-hidden="true" />
      <RecordingClock since={since} />
    </span>
  )
}

interface VoiceButtonProps {
  readonly voice: SpeechInput
  readonly disabled: boolean
  readonly onStart: () => void
}

export function VoiceButton({ voice, disabled, onStart }: VoiceButtonProps) {
  const { t } = useTranslation()
  if (!voice.supported) return null
  const listening = voice.startedAt !== null
  return (
    <>
      <RecordingFeedback startedAt={voice.startedAt} />
      <Button
        variant="ghost"
        className={styles.button}
        data-recording={listening}
        aria-pressed={listening}
        aria-label={t("workspace:voice.start")}
        title={t(listening ? "workspace:voice.stop" : "workspace:voice.start")}
        disabled={disabled && !listening}
        onClick={listening ? voice.stop : onStart}
      >
        <Icon name={listening ? "stop" : "voice"} size="sm" />
      </Button>
    </>
  )
}

export function VoiceError({ error }: { readonly error: SpeechInputError | null }) {
  const { t } = useTranslation()
  const presence = usePresence(error !== null)
  const shown = useLatched(error, error !== null)
  if (!presence.mounted || shown === null) return null
  return (
    <p
      className={styles.error}
      role="alert"
      data-state={presence.state}
      onAnimationEnd={presence.onAnimationEnd}
    >
      <Icon name="alert" size="sm" />
      {t(ERROR_TEXT[shown])}
    </p>
  )
}
