import type { SourceRef } from "@/entities/manual"
import type { Answer, Citation } from "@/entities/vehicle"
import { type MessageKey, useTranslation } from "@/shared/i18n"
import { DataTag, DataText } from "@/shared/ui"
import { listItems } from "../answer-text/answer-segments"
import { AnswerText } from "../answer-text/answer-text"
import styles from "./answer-sections.module.css"
import { SourceList } from "./source-list"

type TextSection = "observations" | "hypotheses" | "checks" | "repair" | "conflicts" | "limitations"
type Section = TextSection | "sources"

const ORDER: readonly Section[] = [
  "observations",
  "hypotheses",
  "checks",
  "repair",
  "conflicts",
  "sources",
  "limitations",
]

const LABEL: Readonly<Record<Section, MessageKey>> = {
  observations: "workspace:answer.observations",
  hypotheses: "workspace:answer.hypotheses",
  checks: "workspace:answer.checks",
  repair: "workspace:answer.repair",
  conflicts: "workspace:answer.conflicts",
  sources: "workspace:answer.sources",
  limitations: "workspace:answer.limitations",
}

const NOTE: Readonly<Partial<Record<Section, MessageKey>>> = {
  hypotheses: "workspace:answer.hypothesisNote",
  conflicts: "workspace:answer.conflictsNote",
}

const GROUNDED: readonly TextSection[] = [
  "observations",
  "hypotheses",
  "checks",
  "repair",
  "conflicts",
]

interface AnswerSectionsProps {
  readonly answer: Answer
  readonly citations: readonly Citation[]
  readonly onOpen: (source: SourceRef) => void
}

function uniqueCitations(citations: readonly Citation[]): Citation[] {
  const seen = new Set<string>()
  return citations.filter((item) => {
    const key = `${item.slug}:${item.pdf_page.toString()}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

interface SectionTextProps {
  readonly text: string
  readonly citations: readonly Citation[]
  readonly numbers: readonly string[]
  readonly onOpen: (source: SourceRef) => void
}

function SectionText({ text, ...rest }: SectionTextProps) {
  const items = listItems(text)
  if (items.length < 2) return <AnswerText text={text} {...rest} />
  return (
    <ol className={styles.list}>
      {items.map((item) => (
        <li key={item}>
          <AnswerText text={item} {...rest} />
        </li>
      ))}
    </ol>
  )
}

export function AnswerSections({ answer, citations, onOpen }: AnswerSectionsProps) {
  const { t } = useTranslation()
  const sources = uniqueCitations(citations)
  const visible = ORDER.filter((section) =>
    section === "sources" ? sources.length > 0 : answer[section].trim() !== "",
  )
  const bare = GROUNDED.every((section) => answer[section].trim() === "")
  const quotes = bare && sources.length > 0
  const ordered = bare
    ? [
        ...visible.filter((section) => section === "limitations"),
        ...visible.filter((section) => section !== "limitations"),
      ]
    : visible
  return (
    <div className={styles.sections}>
      {ordered.map((section) => (
        <section key={section} className={styles.section} data-kind={section}>
          {bare && section === "limitations" ? null : (
            <p className={styles.label}>
              {t(LABEL[section])}
              {section === "sources" && !quotes ? null : <DataTag />}
            </p>
          )}
          {NOTE[section] === undefined ? null : <p className={styles.note}>{t(NOTE[section])}</p>}
          {section === "sources" ? (
            <SourceList sources={sources} quotes={quotes} onOpen={onOpen} />
          ) : null}
          {section === "sources" ? null : (
            <DataText as="div" tagged={false}>
              <SectionText
                text={answer[section]}
                citations={citations}
                numbers={answer.unsupported_numbers}
                onOpen={onOpen}
              />
            </DataText>
          )}
        </section>
      ))}
    </div>
  )
}
