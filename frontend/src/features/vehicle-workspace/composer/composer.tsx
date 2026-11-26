import { useRef, useState } from "react"
import { dataPhrase, type MessageKey, useTranslation } from "@/shared/i18n"
import { Button, Icon, ScrollArea } from "@/shared/ui"
import type { ChatActions } from "../use-chat-actions"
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

interface ComposerProps {
  readonly sessionId: string | null
  readonly actions: ChatActions
  readonly quick: boolean
}

export function Composer({ sessionId, actions, quick }: ComposerProps) {
  const { t } = useTranslation()
  const [text, setText] = useState("")
  const field = useRef<HTMLTextAreaElement>(null)
  const sending = actions.progress.question?.status === "pending"
  const canSend = text.trim() !== "" && !sending
  function send(question: string, restore: boolean) {
    if (sending) return
    if (restore) setText("")
    actions.ask({ text: question, session_id: sessionId }).catch(() => {
      if (restore) setText((current) => (current === "" ? question : current))
    })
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
          aria-label={t("vehicle:chat.note")}
          placeholder={t("vehicle:chat.placeholder")}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
            event.preventDefault()
            if (canSend) send(text.trim(), true)
          }}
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
    </div>
  )
}
