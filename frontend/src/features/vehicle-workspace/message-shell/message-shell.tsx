import type { ReactNode } from "react"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { BrandMark } from "@/shared/ui/brand/brand-mark"
import styles from "./message-shell.module.css"

export type MessageAuthor = "gleam" | "technician"

interface MessageShellProps {
  readonly author: MessageAuthor
  readonly time?: string | undefined
  readonly status?: ReactNode
  readonly fresh?: boolean
  readonly anchor?: string | undefined
  readonly children: ReactNode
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
  children,
}: MessageShellProps) {
  const { t } = useTranslation()
  const agent = author === "gleam"
  const footer = agent ? (
    status
  ) : (
    <>
      {status}
      {time === undefined ? null : <Clock time={time} />}
    </>
  )
  const hasFooter = agent ? status !== undefined : status !== undefined || time !== undefined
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
