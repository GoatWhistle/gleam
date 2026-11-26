import { WaitingNote } from "@/shared/ui"
import { MessageShell } from "../message-shell/message-shell"

interface PendingReplyProps {
  readonly label: string
  readonly since: number
  readonly hint?: string | undefined
}

export function PendingReply({ label, since, hint }: PendingReplyProps) {
  return (
    <MessageShell author="gleam">
      <WaitingNote label={label} since={since} hint={hint} />
    </MessageShell>
  )
}
