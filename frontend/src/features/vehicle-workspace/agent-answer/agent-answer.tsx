import type { Answer, Message, VehicleDetail } from "@/entities/vehicle"
import { DataText } from "@/shared/ui"
import { MessageShell } from "../message-shell/message-shell"
import styles from "./agent-answer.module.css"

const SECTIONS = ["observations", "hypotheses", "checks", "repair", "limitations"] as const

interface AgentAnswerProps {
  readonly message: Message
  readonly vehicle: VehicleDetail
  readonly fresh: boolean
}

function filled(answer: Answer) {
  return SECTIONS.filter((section) => answer[section].trim() !== "")
}

export function AgentAnswer({ message, fresh }: AgentAnswerProps) {
  const answer = message.answer
  if (answer === null) return null
  return (
    <MessageShell author="gleam" time={message.created_at} fresh={fresh}>
      <DataText as="div" className={styles.answer}>
        {filled(answer).map((section) => (
          <p key={section}>{answer[section]}</p>
        ))}
      </DataText>
    </MessageShell>
  )
}
