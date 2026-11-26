import { useMemo } from "react"
import type { SourceRef } from "@/entities/manual"
import type { Citation } from "@/entities/vehicle"
import { dataPhrase, useTranslation } from "@/shared/i18n"
import { MonoText, TextButton } from "@/shared/ui"
import { answerSegments } from "./answer-segments"
import styles from "./answer-text.module.css"

interface AnswerTextProps {
  readonly text: string
  readonly citations: readonly Citation[]
  readonly numbers: readonly string[]
  readonly onOpen: (source: SourceRef) => void
}

function sourceFor(citations: readonly Citation[], manual: string, page: number) {
  const exact = citations.find((item) => item.manual === manual && item.pdf_page === page)
  const document = exact ?? citations.find((item) => item.manual === manual)
  if (document === undefined) return null
  return { manual, slug: document.slug, page, quote: exact?.quote }
}

export function AnswerText({ text, citations, numbers, onOpen }: AnswerTextProps) {
  const { t } = useTranslation()
  const segments = useMemo(
    () =>
      answerSegments(
        text,
        citations.map((item) => item.manual),
        dataPhrase("manual:pageWord"),
        numbers,
      ),
    [text, citations, numbers],
  )
  return (
    <p className={styles.text}>
      {segments.map((segment, index) => {
        const key = `${segment.kind}-${index.toString()}`
        if (segment.kind === "number")
          return (
            <mark key={key} className={styles.unverified}>
              <MonoText>{segment.text}</MonoText>
              <span className="visually-hidden">{t("workspace:answer.unverifiedMark")}</span>
            </mark>
          )
        if (segment.kind === "value") return <MonoText key={key}>{segment.text}</MonoText>
        if (segment.kind === "page") {
          const source = sourceFor(citations, segment.manual, segment.page)
          if (source === null) return <span key={key}>{segment.text}</span>
          return (
            <TextButton key={key} onClick={() => onOpen(source)} title={t("manual:open")}>
              {segment.text}
            </TextButton>
          )
        }
        return <span key={key}>{segment.text}</span>
      })}
    </p>
  )
}
