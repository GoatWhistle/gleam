import { cloneElement, type ReactElement, type ReactNode } from "react"
import type { MessageKey } from "./i18next"
import { useTranslation } from "./use-translation"

export interface RichMessageProps {
  readonly messageKey: MessageKey
  readonly values: Readonly<Record<string, string>>
  readonly parts: Readonly<Record<string, ReactElement>>
}

const TAG = /<(\w+)>(.*?)<\/\1>/g

type Translate = (key: MessageKey, options: Readonly<Record<string, string>>) => string

export function richParts(
  text: string,
  parts: Readonly<Record<string, ReactElement>>,
): ReactNode[] {
  const nodes: ReactNode[] = []
  let last = 0
  for (const match of text.matchAll(TAG)) {
    const [whole, name = "", inner = ""] = match
    if (match.index > last) nodes.push(text.slice(last, match.index))
    const part = parts[name]
    nodes.push(part === undefined ? inner : cloneElement(part, { key: match.index }, inner))
    last = match.index + whole.length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

export function RichMessage({ messageKey, values, parts }: RichMessageProps) {
  const { t } = useTranslation()
  const translate = t as unknown as Translate
  return <>{richParts(translate(messageKey, values), parts)}</>
}
