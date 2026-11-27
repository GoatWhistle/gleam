import type { ReactNode } from "react"
import { type Dictation, useDictation } from "@/entities/speech"
import { useTranslation } from "@/shared/i18n"
import { Button, Icon, VoiceWave } from "@/shared/ui"
import styles from "./garage-search.module.css"

interface GarageSearchProps {
  readonly value: string
  readonly hint: ReactNode
  readonly tools?: ReactNode
  readonly onChange: (value: string) => void
  readonly onSubmit: () => void
}

function VoiceStatus({ voice, hint }: { readonly voice: Dictation; readonly hint: ReactNode }) {
  const { t } = useTranslation()
  if (voice.startedAt !== null) return t("home:search.listening")
  if (voice.transcribing) return t("home:search.transcribing")
  if (voice.error !== null) return t("home:search.voiceError")
  return hint
}

function MicButton({ voice }: { readonly voice: Dictation }) {
  const { t } = useTranslation()
  const listening = voice.startedAt !== null
  const label = t(listening ? "home:search.stop" : "home:search.speak")
  return (
    <Button
      className={styles.mic}
      data-recording={listening || undefined}
      aria-pressed={listening}
      aria-label={label}
      title={label}
      pending={voice.transcribing}
      onClick={listening ? voice.stop : voice.start}
    >
      <Icon name={listening ? "stop" : "voice"} />
    </Button>
  )
}

export function GarageSearch({ value, hint, tools, onChange, onSubmit }: GarageSearchProps) {
  const { t } = useTranslation()
  const voice = useDictation({ language: "ru", onText: (text) => onChange(text.trim()) })
  return (
    <search className={styles.wrap}>
      <form
        className={styles.search}
        data-recording={voice.startedAt === null ? undefined : true}
        onSubmit={(event) => {
          event.preventDefault()
          onSubmit()
        }}
      >
        <span className={styles.lens}>
          <Icon name="search" />
        </span>
        <input
          className={styles.input}
          type="search"
          value={value}
          autoComplete="off"
          aria-label={t("home:search.label")}
          placeholder={t("home:search.placeholder")}
          onChange={(event) => {
            voice.dismiss()
            onChange(event.target.value)
          }}
        />
        {voice.startedAt === null ? null : (
          <VoiceWave level={voice.level} active className={styles.wave} />
        )}
        <span className={styles.tools}>
          {tools}
          {voice.supported ? <MicButton voice={voice} /> : null}
        </span>
      </form>
      <p className={styles.hint} aria-live="polite">
        <VoiceStatus voice={voice} hint={hint} />
      </p>
    </search>
  )
}
