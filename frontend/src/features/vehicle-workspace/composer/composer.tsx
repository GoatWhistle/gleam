import { type ReactNode, useRef, useState } from "react"
import { type DictationEnd, useDictation } from "@/entities/speech"
import { unlockAudio } from "@/shared/hooks"
import { dataPhrase, type MessageKey, useTranslation } from "@/shared/i18n"
import { Swap } from "@/shared/motion"
import { Button, Chip, Icon, ScrollArea } from "@/shared/ui"
import type { ChatActions } from "../use-chat-actions"
import { DICTATION_CODE, type DictationLanguage } from "../voice-input/dictation-languages"
import { StopButton, VoiceError, VoiceTools } from "../voice-input/voice-input"
import styles from "./composer.module.css"

const QUICK_QUESTIONS: readonly {
  readonly key: MessageKey
  readonly icon: "manual" | "vehicle"
}[] = [
  { key: "workspace:quick.checks", icon: "manual" },
  { key: "workspace:quick.drive", icon: "vehicle" },
]

const MAX_QUESTION = 2000

function withDictation(base: string, heard: string): string {
  const start = base.trimEnd()
  return (start === "" ? heard : `${start} ${heard}`).slice(0, MAX_QUESTION)
}

interface ComposerProps {
  readonly sessionId: string | null
  readonly actions: ChatActions
  readonly quick: boolean
  readonly starters?: ReactNode
  readonly lead?: ReactNode
  readonly language: DictationLanguage
  readonly onAsk?: ((voice: boolean) => void) | undefined
}

export function Composer({
  sessionId,
  actions,
  quick,
  starters,
  lead,
  language,
  onAsk,
}: ComposerProps) {
  const { t } = useTranslation()
  const [text, setText] = useState("")
  const field = useRef<HTMLTextAreaElement>(null)
  const draft = useRef("")
  const spoken = useRef(false)
  const sending = actions.progress.question?.status === "pending"
  function dictated(heard: string, end: DictationEnd) {
    const question = withDictation(draft.current, heard)
    spoken.current = true
    if (end === "silence" && !sending) send(question.trim(), true)
    else setText(question)
  }
  const voice = useDictation({ language: DICTATION_CODE[language], onText: dictated })
  const recording = voice.startedAt !== null
  const busy = recording || voice.transcribing
  const canSend = text.trim() !== "" && !sending
  const asking = quick
  function send(question: string, restore: boolean) {
    if (sending) return
    voice.cancel()
    voice.dismiss()
    if (restore) setText("")
    onAsk?.(restore && spoken.current)
    spoken.current = false
    actions.ask({ text: question, session_id: sessionId }).catch(() => {
      if (restore) setText((current) => (current === "" ? question : current))
    })
  }
  function dictate() {
    unlockAudio()
    draft.current = text
    voice.start()
  }
  return (
    <div className={styles.composer}>
      {asking || starters !== undefined || lead !== undefined ? (
        <ScrollArea
          className={styles.scroller}
          onWheel={(event) => {
            const row = event.currentTarget
            if (row.scrollWidth <= row.clientWidth) return
            if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
            row.scrollLeft += event.deltaY
            event.stopPropagation()
          }}
        >
          <ul className={styles.quick} aria-label={t("workspace:quick.label")}>
            {lead}
            {asking
              ? QUICK_QUESTIONS.map((item) => (
                  <li key={item.key}>
                    <Chip icon={item.icon} onClick={() => send(dataPhrase(item.key), false)}>
                      {t(item.key)}
                    </Chip>
                  </li>
                ))
              : null}
            {starters}
          </ul>
        </ScrollArea>
      ) : null}
      <form
        className={styles.form}
        data-recording={recording}
        data-voice={busy}
        onSubmit={(event) => {
          event.preventDefault()
          if (canSend) send(text.trim(), true)
        }}
      >
        <textarea
          ref={field}
          rows={1}
          maxLength={MAX_QUESTION}
          className={styles.input}
          value={text}
          readOnly={busy}
          aria-label={t("vehicle:chat.note")}
          placeholder={t("vehicle:chat.placeholder")}
          onChange={(event) => {
            setText(event.target.value)
            spoken.current = false
            voice.dismiss()
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
            event.preventDefault()
            if (canSend) send(text.trim(), true)
          }}
        />
        <div className={styles.tools}>
          <VoiceTools voice={voice} disabled={sending} onStart={dictate} />
        </div>
        <Swap swapKey={busy ? "stop" : "send"} className={styles.action}>
          {busy ? (
            <StopButton voice={voice} className={styles.send} />
          ) : (
            <Button
              type="submit"
              className={styles.send}
              disabled={!canSend && !sending}
              pending={sending}
              aria-label={t("vehicle:chat.send")}
              title={t("vehicle:chat.send")}
            >
              <Icon name="send" size="sm" />
            </Button>
          )}
        </Swap>
      </form>
      <VoiceError error={voice.error} />
    </div>
  )
}
