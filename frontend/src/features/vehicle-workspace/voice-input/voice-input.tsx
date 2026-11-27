import { clsx } from "clsx"
import { useCallback, useEffect, useRef } from "react"
import type { Dictation, DictationError } from "@/entities/speech"
import { useElapsedSeconds } from "@/shared/hooks"
import { type MessageKey, useFormatters, useTranslation } from "@/shared/i18n"
import { Swap, useLatched, usePresence } from "@/shared/motion"
import { Button, Icon, MenuSelect, VoiceWave } from "@/shared/ui"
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

function refocus(button: HTMLButtonElement | null) {
  const lost = document.activeElement === null || document.activeElement === document.body
  if (button !== null && lost) button.focus({ preventScroll: true })
}

function VoiceStrip({ voice }: { readonly voice: Dictation }) {
  const { t } = useTranslation()
  const listening = voice.startedAt !== null
  const since = useLatched(voice.startedAt, listening)
  return (
    <span className={styles.strip}>
      <Swap swapKey={listening ? "clock" : "note"}>
        {listening && since !== null ? (
          <span className={styles.feedback}>
            <span className={styles.indicator} aria-hidden="true" />
            <RecordingClock since={since} />
          </span>
        ) : (
          <span className={styles.note} role="status">
            {t("workspace:voice.transcribing")}
          </span>
        )}
      </Swap>
      <VoiceWave level={voice.level} active={listening} className={styles.wave} />
    </span>
  )
}

interface VoiceToolsProps {
  readonly voice: Dictation
  readonly disabled: boolean
  readonly language: DictationLanguage
  readonly onLanguage: (language: DictationLanguage) => void
  readonly onStart: () => void
}

export function VoiceTools({ voice, disabled, language, onLanguage, onStart }: VoiceToolsProps) {
  const { t } = useTranslation()
  const busy = voice.startedAt !== null || voice.transcribing
  const wasBusy = useRef(false)
  useEffect(() => {
    if (busy) wasBusy.current = true
  }, [busy])
  const returnFocus = useCallback((button: HTMLButtonElement | null) => {
    if (wasBusy.current) refocus(button)
  }, [])
  if (!voice.supported) return null
  return (
    <Swap swapKey={busy ? "voice" : "idle"} as="div" className={styles.slot}>
      {busy ? (
        <VoiceStrip voice={voice} />
      ) : (
        <div className={styles.tools}>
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
          <Button
            ref={returnFocus}
            variant="ghost"
            className={styles.button}
            aria-label={t("workspace:voice.start")}
            title={t("workspace:voice.start")}
            disabled={disabled}
            onClick={onStart}
          >
            <Icon name="voice" size="sm" />
          </Button>
        </div>
      )}
    </Swap>
  )
}

interface StopButtonProps {
  readonly voice: Dictation
  readonly className?: string | undefined
}

export function StopButton({ voice, className }: StopButtonProps) {
  const { t } = useTranslation()
  const listening = voice.startedAt !== null
  return (
    <Button
      ref={refocus}
      className={clsx(className, styles.stop)}
      aria-label={t("workspace:voice.stop")}
      title={t(TITLE[stateOf(voice)])}
      pending={voice.transcribing}
      onClick={listening ? voice.stop : undefined}
    >
      <Icon name="stop" size="sm" />
    </Button>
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
