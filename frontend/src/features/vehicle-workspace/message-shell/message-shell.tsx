import type { ReactNode } from "react"
import { textLanguage, useFormatters, useTranslation } from "@/shared/i18n"
import { SpeakButton } from "@/shared/ui"
import { BrandMark } from "@/shared/ui/brand/brand-mark"
import { useSpeechLanguage } from "../voice-input/speech-language"
import styles from "./message-shell.module.css"

export type MessageAuthor = "gleam" | "technician"

interface MessageShellProps {
  readonly author: MessageAuthor
  readonly time?: string | undefined
  readonly status?: ReactNode
  readonly fresh?: boolean
  readonly anchor?: string | undefined
  readonly speech?: string | undefined
  readonly children: ReactNode
}

export function MessageSpeech({ text }: { readonly text: string }) {
  const language = useSpeechLanguage()
  return <SpeakButton text={text} lang={language} fallback={textLanguage(text)} />
}

function Clock({ time }: { readonly time: string }) {
  const format = useFormatters()
  return (
    <time className={styles.time} dateTime={time} title={format.dateTime(time)}>
      {format.time(time)}
    </time>
  )
}

export function MessageShell({
  author,
  time,
  status,
  fresh = true,
  anchor,
  speech,
  children,
}: MessageShellProps) {
  const { t } = useTranslation()
  const agent = author === "gleam"
  const spoken = agent && speech !== undefined && speech.trim() !== ""
  const footer = agent ? (
    <>
      {status}
      {spoken ? <MessageSpeech text={speech} /> : null}
    </>
  ) : (
    <>
      {status}
      {time === undefined ? null : <Clock time={time} />}
    </>
  )
  const hasFooter = agent
    ? status !== undefined || spoken
    : status !== undefined || time !== undefined
  return (
    <li
      className={styles.message}
      data-author={author}
      data-fresh={fresh}
      data-anchor={anchor}
      data-motion="fade"
    >
      {agent ? (
        <p className={styles.author}>
          <BrandMark />
          <span className={styles.name}>{t("common:app.name")}</span>
          {time === undefined ? null : <Clock time={time} />}
        </p>
      ) : (
        <span className="visually-hidden">{t("vehicle:chat.technician")}</span>
      )}
      <div className={styles.body}>{children}</div>
      {hasFooter ? <footer className={styles.meta}>{footer}</footer> : null}
    </li>
  )
}
