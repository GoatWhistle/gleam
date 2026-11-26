import { useMemo } from "react"
import type { SourceRef } from "@/entities/manual"
import type { Citation } from "@/entities/vehicle"
import { dataPhrase, useTranslation } from "@/shared/i18n"
import { MonoText, TextButton } from "@/shared/ui"
import { answerSegments, unwrapReferences } from "./answer-segments"
import styles from "./answer-text.module.css"

interface AnswerTextProps {
  readonly text: string
  readonly citations: readonly Citation[]
  readonly numbers: readonly string[]
  readonly onOpen: (source: SourceRef) => void
}

const KIND: Readonly<Record<string, "manual:kind.re" | "manual:kind.rk">> = {
  re: "manual:kind.re",
  rk: "manual:kind.rk",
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
      unwrapReferences(
        answerSegments(
          text,
          citations.map((item) => item.manual),
          dataPhrase("manual:pageWord"),
          numbers,
        ),
      ),
    [text, citations, numbers],
  )
  const single = new Set(citations.map((item) => item.slug)).size <= 1
  const label = (slug: string, page: number) => {
    const kind = KIND[slug.split("-").at(-1) ?? ""]
    return single || kind === undefined
      ? t("manual:pageRef", { page })
      : t("manual:kindRef", { kind: t(kind), page })
  }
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
        if (segment.kind === "page") {
          const source = sourceFor(citations, segment.manual, segment.page)
          if (source === null) return <span key={key}>{segment.text}</span>
          return (
            <TextButton
              key={key}
              variant="reference"
              icon="document"
              onClick={() => onOpen(source)}
              title={t("manual:refTitle", { manual: source.manual, page: source.page })}
            >
              {label(source.slug, source.page)}
            </TextButton>
          )
        }
        return <span key={key}>{segment.text}</span>
      })}
    </p>
  )
}
