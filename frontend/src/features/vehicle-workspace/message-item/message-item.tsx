import {
  allowsTicket,
  answersQuestion,
  checkSearch,
  explanationOf,
  isAnomaly,
  type Message,
  type VehicleDetail,
} from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { Button, ButtonLink, DataText } from "@/shared/ui"
import { AgentAnswer } from "../agent-answer/agent-answer"
import { ContinuedContext, MessageShell } from "../message-shell/message-shell"
import type { ChatActions } from "../use-chat-actions"
import { VerdictMessage } from "../verdict-message/verdict-message"
import styles from "./message-item.module.css"

interface MessageItemProps {
  readonly message: Message
  readonly vehicle: VehicleDetail
  readonly actions: ChatActions
  readonly fresh: boolean
}

function VerdictItem({ message, vehicle, actions, fresh }: MessageItemProps) {
  const { t } = useTranslation()
  const diagnosis = message.diagnosis
  if (diagnosis === null) return null
  const explaining =
    actions.progress.explanation?.status === "pending" &&
    actions.progress.explanation.variables === diagnosis.session_id
  const explained = explanationOf(vehicle.messages, message) !== undefined
  const canExplain = isAnomaly(diagnosis) && !explained && !explaining
  const ticket = allowsTicket(diagnosis)
  const orderPath = `/vehicles/${encodeURIComponent(vehicle.vehicle_id)}/order${checkSearch(diagnosis.session_id)}`
  return (
    <VerdictMessage
      diagnosis={diagnosis}
      time={message.created_at}
      fresh={fresh}
      actions={
        ticket || canExplain ? (
          <>
            {ticket ? (
              <ButtonLink to={orderPath} icon="order" size="compact">
                {t("workspace:verdict.ticket")}
              </ButtonLink>
            ) : null}
            {canExplain ? (
              <Button
                variant="secondary"
                size="compact"
                icon="manual"
                onClick={() => actions.explain(diagnosis.session_id)}
              >
                {t("workspace:verdict.explain")}
              </Button>
            ) : null}
          </>
        ) : undefined
      }
    />
  )
}

export function MessageItem(props: MessageItemProps) {
  const { message, vehicle, fresh } = props
  const compact = answersQuestion(vehicle.messages, message)
  if (message.diagnosis !== null && message.answer !== null)
    return (
      <>
        <VerdictItem {...props} />
        <ContinuedContext value={false}>
          <AgentAnswer message={message} vehicle={vehicle} fresh={fresh} compact={compact} />
        </ContinuedContext>
      </>
    )
  if (message.diagnosis !== null) return <VerdictItem {...props} />
  if (message.answer !== null)
    return <AgentAnswer message={message} vehicle={vehicle} fresh={fresh} compact={compact} />
  return (
    <MessageShell
      author={message.role}
      time={message.created_at}
      fresh={fresh}
      speech={message.text}
    >
      <DataText as="p" className={styles.text}>
        {message.text}
      </DataText>
    </MessageShell>
  )
}
