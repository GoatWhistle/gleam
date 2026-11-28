import type { ReactNode } from "react"
import type { SourceRef } from "@/entities/manual"
import type { Answer, Citation } from "@/entities/vehicle"
import { type MessageKey, useTranslation } from "@/shared/i18n"
import { DataTag, DataText, Disclosure } from "@/shared/ui"
import { splitLead } from "../answer-text/answer-lead"
import { listItems } from "../answer-text/answer-segments"
import { AnswerText } from "../answer-text/answer-text"
import styles from "./answer-sections.module.css"
import { SourceList } from "./source-list"

type TextSection = "observations" | "hypotheses" | "checks" | "repair" | "conflicts" | "limitations"
type Section = TextSection | "sources"
type SectionTexts = Readonly<Record<TextSection, string>>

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
  readonly compact?: boolean
  readonly focus?: boolean
  readonly preface?: ReactNode
  readonly trailing?: ReactNode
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

interface SectionListProps {
  readonly sections: readonly Section[]
  readonly texts: SectionTexts
  readonly sources: readonly Citation[]
  readonly citations: readonly Citation[]
  readonly numbers: readonly string[]
  readonly bare: boolean
  readonly onOpen: (source: SourceRef) => void
}

function SectionList({ sections, texts, sources, bare, ...rest }: SectionListProps) {
  const { t } = useTranslation()
  const quotes = bare && sources.length > 0
  return sections.map((section) => (
    <section key={section} className={styles.section} data-kind={section}>
      {bare && section === "limitations" ? null : (
        <p className={styles.label}>
          {t(LABEL[section])}
          {section === "sources" && !quotes ? null : <DataTag />}
        </p>
      )}
      {NOTE[section] === undefined ? null : <p className={styles.note}>{t(NOTE[section])}</p>}
      {section === "sources" ? (
        <SourceList sources={sources} quotes={quotes} onOpen={rest.onOpen} />
      ) : (
        <DataText as="div" tagged={false}>
          <SectionText text={texts[section]} {...rest} />
        </DataText>
      )}
    </section>
  ))
}

interface MoreSectionsProps extends Omit<SectionListProps, "bare"> {
  readonly preface?: ReactNode
  readonly trailing?: ReactNode
}

function MoreSections({ sections, preface, trailing, ...rest }: MoreSectionsProps) {
  const { t } = useTranslation()
  if (sections.length === 0 && (preface === undefined || preface === null)) return trailing ?? null
  return (
    <Disclosure
      summary={t("workspace:answer.more")}
      collapseLabel={t("workspace:answer.less")}
      trailing={trailing}
    >
      <div className={styles.sections}>
        {preface}
        <SectionList sections={sections} bare={false} {...rest} />
      </div>
    </Disclosure>
  )
}

const FOCUSED: readonly Section[] = ["checks", "conflicts"]

function present(texts: SectionTexts, sources: readonly Citation[]): Section[] {
  return ORDER.filter((section) =>
    section === "sources" ? sources.length > 0 : texts[section].trim() !== "",
  )
}

export function AnswerSections({
  answer,
  citations,
  compact = false,
  focus = false,
  preface,
  trailing,
  onOpen,
}: AnswerSectionsProps) {
  const sources = uniqueCitations(citations)
  const shared = { sources, citations, numbers: answer.unsupported_numbers, onOpen }
  const visible = present(answer, sources)
  const bare = GROUNDED.every((section) => answer[section].trim() === "")
  if (focus && answer.checks.trim() !== "")
    return (
      <div className={styles.sections}>
        <SectionList
          sections={visible.filter((section) => FOCUSED.includes(section))}
          texts={answer}
          bare={false}
          {...shared}
        />
        <MoreSections
          sections={visible.filter((section) => !FOCUSED.includes(section))}
          texts={answer}
          preface={preface}
          trailing={trailing}
          {...shared}
        />
      </div>
    )
  const lead =
    compact && !bare && listItems(answer.observations).length < 2
      ? splitLead(
          answer.observations,
          citations.map((item) => item.manual),
        )
      : null
  if (lead === null || lead[0] === "") {
    const ordered = bare
      ? [
          ...visible.filter((s) => s === "limitations"),
          ...visible.filter((s) => s !== "limitations"),
        ]
      : visible
    return (
      <div className={styles.sections}>
        <SectionList sections={ordered} texts={answer} bare={bare} {...shared} />
        {trailing}
      </div>
    )
  }
  const details = { ...answer, observations: lead[1] }
  const hidden = present(details, sources).filter((section) => section !== "conflicts")
  return (
    <div className={styles.sections}>
      <DataText as="div" className={styles.lead}>
        <AnswerText text={lead[0]} citations={citations} numbers={shared.numbers} onOpen={onOpen} />
      </DataText>
      <SectionList
        sections={visible.filter((section) => section === "conflicts")}
        texts={answer}
        bare={false}
        {...shared}
      />
      <MoreSections sections={hidden} texts={details} trailing={trailing} {...shared} />
    </div>
  )
}
