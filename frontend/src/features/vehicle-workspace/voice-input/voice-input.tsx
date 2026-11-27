import type { Dictation, DictationError } from "@/entities/speech"
import { useElapsedSeconds } from "@/shared/hooks"
import { type MessageKey, useFormatters, useTranslation } from "@/shared/i18n"
import { useLatched, usePresence } from "@/shared/motion"
import { Button, Icon, MenuSelect } from "@/shared/ui"
import {
  DICTATION_LANGUAGES,
  DICTATION_NAME,
  DICTATION_SHORT,
  type DictationLanguage,
} from "./dictation-languages"
import styles from "./voice-input.module.css"

const MINUTE_SECONDS = 60

type VoiceState = "idle" | "listening" | "transcribing"

const TITLE: Readonly<Record<VoiceState, MessageKey>> = {
  idle: "workspace:voice.start",
  listening: "workspace:voice.stop",
  transcribing: "workspace:voice.transcribing",
}

function stateOf(voice: Dictation): VoiceState {
  if (voice.transcribing) return "transcribing"
  return voice.startedAt === null ? "idle" : "listening"
}

const ERROR_TEXT: Readonly<Record<DictationError, MessageKey>> = {
  denied: "workspace:voice.error.denied",
  silence: "workspace:voice.error.silence",
  network: "workspace:voice.error.network",
  unavailable: "workspace:voice.error.unavailable",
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
  readonly voice: Dictation
  readonly disabled: boolean
  readonly language: DictationLanguage
  readonly onLanguage: (language: DictationLanguage) => void
  readonly onStart: () => void
}

export function VoiceButton({ voice, disabled, language, onLanguage, onStart }: VoiceButtonProps) {
  const { t } = useTranslation()
  if (!voice.supported) return null
  const listening = voice.startedAt !== null
  return (
    <>
      <RecordingFeedback startedAt={voice.startedAt} />
      {listening || voice.transcribing ? null : (
        <MenuSelect
          label={t("workspace:voice.language.label")}
          value={language}
          onChange={onLanguage}
          options={DICTATION_LANGUAGES.map((value) => ({
            value,
            label: t(DICTATION_NAME[value]),
            short: t(DICTATION_SHORT[value]),
          }))}
        />
      )}
      <Button
        variant="ghost"
        className={styles.button}
        data-recording={listening}
        aria-pressed={listening}
        aria-label={t("workspace:voice.start")}
        title={t(TITLE[stateOf(voice)])}
        disabled={disabled && !listening}
        pending={voice.transcribing}
        onClick={listening ? voice.stop : onStart}
      >
        <Icon name={listening ? "stop" : "voice"} size="sm" />
      </Button>
    </>
  )
}

export function VoiceError({ error }: { readonly error: DictationError | null }) {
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
