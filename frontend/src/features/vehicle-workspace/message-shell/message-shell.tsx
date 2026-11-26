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
  readonly children: ReactNode
}

export function MessageShell({ author, time, status, fresh = true, children }: MessageShellProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  return (
    <li className={styles.message} data-author={author} data-fresh={fresh} data-motion="fade">
      {author === "gleam" ? (
        <span className={styles.author}>
          <BrandMark />
          <span className="visually-hidden">{t("common:app.name")}</span>
        </span>
      ) : (
        <span className="visually-hidden">{t("vehicle:chat.technician")}</span>
      )}
      <div className={styles.bubble}>
        {children}
        {time === undefined && status === undefined ? null : (
          <footer className={styles.meta}>
            {status}
            {time === undefined ? null : (
              <time dateTime={time} title={format.dateTime(time)}>
                {format.time(time)}
              </time>
            )}
          </footer>
        )}
      </div>
    </li>
  )
}
