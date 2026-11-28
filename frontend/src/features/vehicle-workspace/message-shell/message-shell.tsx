import { createContext, type ReactNode, use } from "react"
import { textLanguage, useFormatters, useTranslation } from "@/shared/i18n"
import { SpeakButton } from "@/shared/ui"
import { BrandMark } from "@/shared/ui/brand/brand-mark"
import { useSpeechLanguage } from "../voice-input/speech-language"
import styles from "./message-shell.module.css"

export type MessageAuthor = "gleam" | "technician"

export const ContinuedContext = createContext(false)

export const AutoSpeakContext = createContext<(() => boolean) | null>(null)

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
  const claim = use(AutoSpeakContext)
  return (
    <SpeakButton
      text={text}
      lang={language}
      fallback={textLanguage(text)}
      autoPlay={claim ?? undefined}
    />
  )
}

function Clock({ time }: { readonly time: string }) {
  const format = useFormatters()
  return (
    <time className={styles.time} dateTime={time} title={format.dateTime(time)}>
      {format.time(time)}
    </time>
  )
}

function Author({ agent, time }: { readonly agent: boolean; readonly time?: string | undefined }) {
  const { t } = useTranslation()
  const continued = use(ContinuedContext)
  if (!agent) return <span className="visually-hidden">{t("vehicle:chat.technician")}</span>
  if (continued) return null
  return (
    <p className={styles.author}>
      <BrandMark />
      <span className={styles.name}>{t("common:app.name")}</span>
      {time === undefined ? null : <Clock time={time} />}
    </p>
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
      <Author agent={agent} time={time} />
      <div className={styles.body}>{children}</div>
      {hasFooter ? <footer className={styles.meta}>{footer}</footer> : null}
    </li>
  )
}
