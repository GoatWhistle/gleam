import { CitationChip, type SourceRef } from "@/entities/manual"
import type { Answer, Citation } from "@/entities/vehicle"
import { type MessageKey, useTranslation } from "@/shared/i18n"
import { DataTag, DataText, Icon, type IconName } from "@/shared/ui"
import { AnswerText } from "../answer-text/answer-text"
import styles from "./answer-sections.module.css"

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

const ICON: Readonly<Record<Section, IconName>> = {
  observations: "diagnosis",
  hypotheses: "hypothesis",
  checks: "success",
  repair: "repair",
  conflicts: "alert",
  sources: "document",
  limitations: "info",
}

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

export function AnswerSections({ answer, citations, onOpen }: AnswerSectionsProps) {
  const { t } = useTranslation()
  const sources = uniqueCitations(citations)
  const visible = ORDER.filter((section) =>
    section === "sources" ? sources.length > 0 : answer[section].trim() !== "",
  )
  const quotes = visible.length === 1 && visible[0] === "sources"
  return (
    <div className={styles.sections}>
      {visible.map((section) => (
        <section key={section} className={styles.section} data-kind={section}>
          <p className={styles.label}>
            <Icon name={ICON[section]} size="sm" />
            {t(LABEL[section])}
            {section === "sources" && !quotes ? null : <DataTag />}
          </p>
          {NOTE[section] === undefined ? null : <p className={styles.note}>{t(NOTE[section])}</p>}
          {section === "sources" ? (
            <ul className={quotes ? styles.quotes : styles.chips}>
              {sources.map((item) => (
                <li key={`${item.slug}-${item.pdf_page.toString()}`}>
                  <CitationChip
                    manual={item.manual}
                    page={item.pdf_page}
                    onOpen={() =>
                      onOpen({
                        manual: item.manual,
                        slug: item.slug,
                        page: item.pdf_page,
                        quote: item.quote,
                      })
                    }
                  />
                  {quotes ? (
                    <DataText as="blockquote" tagged={false} className={styles.quote}>
                      {item.quote}
                    </DataText>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <DataText as="div" tagged={false}>
              <AnswerText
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
