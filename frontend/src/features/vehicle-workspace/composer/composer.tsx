import { useRef, useState } from "react"
import { useSpeechInput, useStoredChoice } from "@/shared/hooks"
import { dataPhrase, type MessageKey, useTranslation } from "@/shared/i18n"
import { Button, Icon, ScrollArea } from "@/shared/ui"
import type { ChatActions } from "../use-chat-actions"
import { DICTATION_LANGUAGES, DICTATION_STORAGE_KEY } from "../voice-input/dictation-languages"
import { VoiceButton, VoiceError } from "../voice-input/voice-input"
import styles from "./composer.module.css"

const QUICK_QUESTIONS: readonly {
  readonly key: MessageKey
  readonly icon: "manual" | "vehicle" | "order"
}[] = [
  { key: "workspace:quick.checks", icon: "manual" },
  { key: "workspace:quick.drive", icon: "vehicle" },
  { key: "workspace:quick.ticket", icon: "order" },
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
}

export function Composer({ sessionId, actions, quick }: ComposerProps) {
  const { t } = useTranslation()
  const [text, setText] = useState("")
  const field = useRef<HTMLTextAreaElement>(null)
  const draft = useRef("")
  const [language, setLanguage] = useStoredChoice(
    DICTATION_STORAGE_KEY,
    DICTATION_LANGUAGES,
    "ru-RU",
  )
  const voice = useSpeechInput({
    lang: language,
    onText: (heard) => setText(withDictation(draft.current, heard)),
  })
  const listening = voice.startedAt !== null
  const sending = actions.progress.question?.status === "pending"
  const canSend = text.trim() !== "" && !sending
  function send(question: string, restore: boolean) {
    if (sending) return
    voice.cancel()
    voice.dismiss()
    if (restore) setText("")
    actions.ask({ text: question, session_id: sessionId }).catch(() => {
      if (restore) setText((current) => (current === "" ? question : current))
    })
  }
  function dictate() {
    draft.current = text
    voice.start()
  }
  return (
    <div className={styles.composer}>
      {quick ? (
        <ScrollArea className={styles.scroller}>
          <fieldset className={styles.quick}>
            <legend className="visually-hidden">{t("workspace:quick.label")}</legend>
            {QUICK_QUESTIONS.map((item) => (
              <Button
                key={item.key}
                variant="secondary"
                size="compact"
                icon={item.icon}
                disabled={sending}
                onClick={() => send(dataPhrase(item.key), false)}
              >
                {t(item.key)}
              </Button>
            ))}
          </fieldset>
        </ScrollArea>
      ) : null}
      <form
        className={styles.form}
        data-recording={listening}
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
          readOnly={listening}
          aria-label={t("vehicle:chat.note")}
          placeholder={t("vehicle:chat.placeholder")}
          onChange={(event) => {
            setText(event.target.value)
            voice.dismiss()
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
            event.preventDefault()
            if (canSend) send(text.trim(), true)
          }}
        />
        <VoiceButton
          voice={voice}
          disabled={sending}
          language={language}
          onLanguage={setLanguage}
          onStart={dictate}
        />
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
      </form>
      <VoiceError error={voice.error} />
    </div>
  )
}
