import { useMemo, useState } from "react"
import { SourceDialog, type SourceRef } from "@/entities/manual"
import {
  type Answer,
  type Citation,
  checkSearch,
  type Message,
  refusalText,
  type VehicleDetail,
} from "@/entities/vehicle"
import { dataPhrase, textLanguage, useTranslation } from "@/shared/i18n"
import { Banner, ButtonLink, CopyButton, DataText, SpeakButton } from "@/shared/ui"
import { AnswerSections } from "../answer-sections/answer-sections"
import { leadSentence, plainText } from "../answer-text/spoken-text"
import { MessageShell } from "../message-shell/message-shell"
import { ToolTrace } from "../tool-trace/tool-trace"
import styles from "./agent-answer.module.css"

interface AgentAnswerProps {
  readonly message: Message
  readonly vehicle: VehicleDetail
  readonly fresh: boolean
}

function TicketNote({ message, vehicle }: Omit<AgentAnswerProps, "fresh">) {
  const { t } = useTranslation()
  const ticket = message.ticket
  if (ticket === null) return null
  const path = `/vehicles/${encodeURIComponent(vehicle.vehicle_id)}/order${checkSearch(message.session_id)}`
  const draft = ticket.kind === "draft"
  return (
    <Banner
      tone={draft ? "agent" : "warning"}
      icon={draft ? "order" : "alert"}
      title={t(draft ? "workspace:answer.draftReady" : "workspace:answer.draftRefused")}
      action={
        <ButtonLink to={path} icon="order" size="compact" variant={draft ? "primary" : "secondary"}>
          {t(draft ? "workspace:answer.openDraft" : "workspace:answer.openRefusal")}
        </ButtonLink>
      }
    >
      {draft ? null : <p>{t(refusalText(ticket.reason))}</p>}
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

function useSpoken(answer: Answer | null, citations: readonly Citation[]): string {
  return useMemo(() => {
    if (answer === null) return ""
    const lead = answer.observations.trim() !== ""
    const text = plainText(
      lead ? answer.observations : answer.limitations,
      citations.map((item) => item.manual),
      dataPhrase("manual:pageWord"),
    )
    return lead ? leadSentence(text) : text
  }, [answer, citations])
}

export function AgentAnswer({ message, vehicle, fresh }: AgentAnswerProps) {
  const { t } = useTranslation()
  const [source, setSource] = useState<SourceRef | null>(null)
  const spoken = useSpoken(message.answer, message.citations)
  const answer = message.answer
  if (answer === null) return null
  return (
    <MessageShell
      author="gleam"
      time={message.created_at}
      fresh={fresh}
      status={<SpeakButton text={spoken} lang={textLanguage(spoken)} />}
    >
      <ToolTrace tools={message.tools} mode={message.mode} />
      {answer.no_instruction ? (
        <NoInstruction text={answer.limitations} engine={vehicle.engine_model} />
      ) : (
        <>
          {answer.unsupported_ban ? (
            <Banner tone="warning" icon="alert">
              {t("workspace:answer.ban")}
            </Banner>
          ) : null}
          <AnswerSections answer={answer} citations={message.citations} onOpen={setSource} />
          {answer.unsupported_numbers.length > 0 ? (
            <p className={styles.legend}>
              <mark className={styles.sample}>{answer.unsupported_numbers[0]}</mark>
              {t("workspace:answer.unverified")}
            </p>
          ) : null}
        </>
      )}
      <TicketNote message={message} vehicle={vehicle} />
      <SourceDialog source={source} onClose={() => setSource(null)} />
    </MessageShell>
  )
}
