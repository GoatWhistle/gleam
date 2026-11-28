import { useMemo } from "react"
import type { SourceRef } from "@/entities/manual"
import type { Citation } from "@/entities/vehicle"
import { dataPhrase, useTranslation } from "@/shared/i18n"
import { TextButton } from "@/shared/ui"
import { answerSegments, dropRepeatedPages, unwrapReferences } from "./answer-segments"
import styles from "./answer-text.module.css"

export interface AnswerTextProps {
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
  return { manual, slug: document.slug, page, quote: exact?.quote, figure: exact?.figure }
}

type PageSource = NonNullable<ReturnType<typeof sourceFor>>

interface PageRefProps {
  readonly source: PageSource
  readonly follows: boolean
  readonly label: string
  readonly onOpen: (source: SourceRef) => void
}

function PageRef({ source, follows, label, onOpen }: PageRefProps) {
  const { t } = useTranslation()
  return (
    <>
      {follows ? ", " : null}
      <TextButton
        variant="reference"
        icon={follows ? undefined : "document"}
        onClick={() => onOpen(source)}
        title={t("manual:refTitle", { manual: source.manual, page: source.page })}
      >
        {follows ? (
          <>
            <span aria-hidden="true">{source.page}</span>
            <span className="visually-hidden">{label}</span>
          </>
        ) : (
          label
        )}
      </TextButton>
    </>
  )
}

export function AnswerInline({ text, citations, numbers, onOpen }: AnswerTextProps) {
  const { t } = useTranslation()
  const segments = useMemo(
    () =>
      dropRepeatedPages(
        unwrapReferences(
          answerSegments(
            text,
            citations.map((item) => item.manual),
            dataPhrase("manual:pageWord"),
            numbers,
          ),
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
    <>
      {segments.map((segment, index) => {
        const key = `${segment.kind}-${index.toString()}`
        if (segment.kind === "number")
          return (
            <mark key={key} className={styles.unverified}>
              {segment.text}
              <span className="visually-hidden">{t("workspace:answer.unverifiedMark")}</span>
            </mark>
          )
        if (segment.kind === "page") {
          const source = sourceFor(citations, segment.manual, segment.page)
          if (source === null) return <span key={key}>{segment.text}</span>
          return (
            <PageRef
              key={key}
              source={source}
              follows={segment.follows === true}
              label={label(source.slug, source.page)}
              onOpen={onOpen}
            />
          )
        }
        return <span key={key}>{segment.text}</span>
      })}
    </>
  )
}
