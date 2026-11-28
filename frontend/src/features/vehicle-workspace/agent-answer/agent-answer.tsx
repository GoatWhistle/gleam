import { useMemo } from "react"
import { FigureStrip, SourcePanel, type SourceRef, sourceKey } from "@/entities/manual"
import {
  type Answer,
  type Citation,
  checkSearch,
  type Message,
  refusalText,
  type VehicleDetail,
} from "@/entities/vehicle"
import { useBackLayer } from "@/shared/hooks"
import { dataPhrase, useTranslation } from "@/shared/i18n"
import { Banner, ButtonLink, CopyButton, DataText } from "@/shared/ui"
import { AnswerSections } from "../answer-sections/answer-sections"
import { leadSentence, plainText } from "../answer-text/answer-lead"
import { AnswerTrust } from "../answer-trust/answer-trust"
import { MessageShell, MessageSpeech } from "../message-shell/message-shell"
import styles from "./agent-answer.module.css"

interface AgentAnswerProps {
  readonly message: Message
  readonly vehicle: VehicleDetail
  readonly fresh: boolean
  readonly compact?: boolean
}

function TicketNote({ message, vehicle }: Pick<AgentAnswerProps, "message" | "vehicle">) {
  const { t } = useTranslation()
  const ticket = message.ticket
  if (ticket === null) return null
  const path = `/vehicles/${encodeURIComponent(vehicle.vehicle_id)}/order${checkSearch(message.session_id)}`
  const draft = ticket.kind === "draft"
  if (draft)
    return (
      <div className={styles.draft}>
        <p>{t("workspace:answer.draftReady")}</p>
        <ButtonLink to={path} icon="order" size="compact" variant="secondary">
          {t("workspace:answer.openDraft")}
        </ButtonLink>
      </div>
    )
  return (
    <Banner
      tone="warning"
      icon="alert"
      title={t("workspace:answer.draftRefused")}
      action={
        <ButtonLink to={path} icon="order" size="compact" variant="secondary">
          {t("workspace:answer.openRefusal")}
        </ButtonLink>
      }
    >
      <p>{t(refusalText(ticket.reason))}</p>
    </Banner>
  )
}

function NoInstruction({ text, engine }: { readonly text: string; readonly engine: string }) {
  const { t } = useTranslation()
  return (
    <Banner
      tone="warning"
      icon="manual"
      title={t("workspace:answer.noInstruction", { engine })}
      action={text.trim() === "" ? undefined : <CopyButton text={text} />}
    >
      {text.trim() === "" ? null : (
        <DataText as="p" className={styles.recommendation}>
          {text}
        </DataText>
      )}
    </Banner>
  )
}

function figuresOf(citations: readonly Citation[]): SourceRef[] {
  return citations
    .filter((item) => item.figure)
    .map((item) => ({ manual: item.manual, slug: item.slug, page: item.pdf_page, figure: true }))
}

function useSpoken(answer: Answer | null, citations: readonly Citation[], focus: boolean): string {
  return useMemo(() => {
    if (answer === null) return ""
    const manuals = citations.map((item) => item.manual)
    const page = dataPhrase("manual:pageWord")
    if (focus) return plainText(answer.checks, manuals, page)
    const lead = answer.observations.trim() !== ""
    const text = plainText(lead ? answer.observations : answer.limitations, manuals, page)
    return lead ? leadSentence(text) : text
  }, [answer, citations, focus])
}

export function AgentAnswer({ message, vehicle, fresh, compact = false }: AgentAnswerProps) {
  const { t } = useTranslation()
  const sources = useBackLayer<SourceRef>("source", sourceKey)
  const source = sources.value
  const setSource = sources.open
  const answer = message.answer
  const focus = !compact && answer !== null && answer.checks.trim() !== ""
  const spoken = useSpoken(answer, message.citations, focus)
  if (answer === null) return null
  const ban = answer.unsupported_ban ? (
    <Banner tone="warning" icon="alert">
      {t("workspace:answer.ban")}
    </Banner>
  ) : null
  return (
    <MessageShell
      author="gleam"
      time={message.created_at}
      fresh={fresh}
      speech={answer.no_instruction ? spoken : undefined}
    >
      {answer.no_instruction ? (
        <NoInstruction text={answer.limitations} engine={vehicle.engine_model} />
      ) : (
        <>
          {focus ? null : ban}
          <AnswerSections
            answer={answer}
            citations={message.citations}
            compact={compact}
            focus={focus}
            preface={focus ? ban : null}
            trailing={spoken.trim() === "" ? undefined : <MessageSpeech text={spoken} />}
            onOpen={setSource}
          />
          {answer.insufficient ? null : (
            <FigureStrip figures={figuresOf(message.citations)} onOpen={setSource} />
          )}
          <AnswerTrust answer={answer} />
        </>
      )}
      <TicketNote message={message} vehicle={vehicle} />
      <SourcePanel source={source} onClose={sources.close} />
    </MessageShell>
  )
}
