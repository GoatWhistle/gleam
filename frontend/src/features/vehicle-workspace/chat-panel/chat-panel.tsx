import { useState } from "react"
import { useSelectedCheck, type VehicleDetail, verdictMessage } from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { Banner, Button } from "@/shared/ui"
import { Composer } from "../composer/composer"
import { Conversation, type ConversationInsert } from "../conversation/conversation"
import { DeviationMessage } from "../deviation-message/deviation-message"
import { useChatActions } from "../use-chat-actions"
import styles from "./chat-panel.module.css"

interface ChatPanelProps {
  readonly vehicle: VehicleDetail
}

export function ChatPanel({ vehicle }: ChatPanelProps) {
  const { t } = useTranslation()
  const { selected } = useSelectedCheck(vehicle.checks)
  const actions = useChatActions(vehicle.vehicle_id)
  const session = selected?.session_id
  const verdict = verdictMessage(vehicle.messages, session)
  const diagnosing = actions.progress.diagnosis?.status === "pending"
  const request = () => {
    if (session !== undefined) actions.requestDiagnosis(session)
  }
  const [chart, setChart] = useState<{ readonly vehicle: string; readonly after: number }>()
  const insert: ConversationInsert | undefined =
    chart?.vehicle === vehicle.vehicle_id
      ? { after: chart.after, node: <DeviationMessage checks={vehicle.checks} /> }
      : undefined
  const chartAction =
    vehicle.checks.length === 0 ? undefined : (
      <Button
        variant="secondary"
        icon="chart"
        onClick={() => setChart({ vehicle: vehicle.vehicle_id, after: vehicle.messages.length })}
      >
        {t("workspace:deviation.show")}
      </Button>
    )
  return (
    <div className={styles.panel}>
      {selected === undefined ? (
        <Banner tone="info" icon="info">
          {t("workspace:picker.none")}
        </Banner>
      ) : null}
      <Conversation vehicle={vehicle} actions={actions} insert={insert} emptyAction={chartAction} />
      <div className={styles.dock}>
        {verdict === undefined && session !== undefined ? (
          <Button
            icon="diagnosis"
            pending={diagnosing}
            className={styles.primary}
            onClick={request}
          >
            {t("workspace:diagnose")}
          </Button>
        ) : null}
        <Composer sessionId={session ?? null} actions={actions} quick={verdict !== undefined} />
      </div>
    </div>
  )
}
