import { clsx } from "clsx"
import type { ReactNode } from "react"
import { DATA_LANGUAGE } from "../../../i18n"
import { DataTag } from "../data-tag/data-tag"
import styles from "./data-text.module.css"

export interface DataTextProps {
  readonly as?: "span" | "p" | "div" | "blockquote"
  readonly tagged?: boolean
  readonly className?: string | undefined
  readonly children: ReactNode
}

export function DataText({ as: Tag = "span", tagged = true, className, children }: DataTextProps) {
  return (
    <Tag lang={DATA_LANGUAGE} className={clsx(styles.text, className)}>
      {children}
      {tagged ? <DataTag /> : null}
    </Tag>
  )
}
