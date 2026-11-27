import { useState } from "react"
import { useSelectedCheck, type VehicleDetail, verdictMessage } from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { Banner, Chip, ScrollArea } from "@/shared/ui"
import { Composer } from "../composer/composer"
import { Conversation, type ConversationInsert } from "../conversation/conversation"
import { DeviationMessage } from "../deviation-message/deviation-message"
import { useChatActions } from "../use-chat-actions"
import styles from "./chat-panel.module.css"

interface ChatPanelProps {
  readonly vehicle: VehicleDetail
  readonly history: boolean
}

export function ChatPanel({ vehicle, history }: ChatPanelProps) {
  const { t } = useTranslation()
  const { selected } = useSelectedCheck(vehicle.checks)
  const actions = useChatActions(vehicle.vehicle_id)
  const session = selected?.session_id
  const verdict = verdictMessage(vehicle.messages, session)
  const diagnosing = actions.progress.diagnosis?.status === "pending"
  const request = () => {
    if (session !== undefined) actions.requestDiagnosis(session)
  }
  const [chart, setChart] = useState<
    { readonly vehicle: string; readonly after: number } | undefined
  >(() =>
    history && vehicle.checks.length > 0
      ? { vehicle: vehicle.vehicle_id, after: vehicle.messages.length }
      : undefined,
  )
  const insert: ConversationInsert | undefined =
    chart?.vehicle === vehicle.vehicle_id
      ? { after: chart.after, node: <DeviationMessage checks={vehicle.checks} /> }
      : undefined
  const canDiagnose = verdict === undefined && session !== undefined && !diagnosing
  const canChart = insert === undefined && vehicle.checks.length > 0
  const showChart = () => setChart({ vehicle: vehicle.vehicle_id, after: vehicle.messages.length })
  return (
    <div className={styles.panel}>
      {selected === undefined ? (
        <Banner tone="info" icon="info">
          {t("workspace:picker.none")}
        </Banner>
      ) : null}
      <Conversation
        vehicle={vehicle}
        actions={actions}
        insert={insert}
        checkedAt={selected?.checked_at}
      />
      <div className={styles.dock}>
        {canDiagnose || canChart ? (
          <ScrollArea className={styles.scroller}>
            <ul className={styles.starters}>
              {canDiagnose ? (
                <li>
                  <Chip icon="diagnosis" onClick={request}>
                    {t("workspace:diagnose")}
                  </Chip>
                </li>
              ) : null}
              {canChart ? (
                <li>
                  <Chip icon="chart" onClick={showChart}>
                    {t("workspace:deviation.show")}
                  </Chip>
                </li>
              ) : null}
            </ul>
          </ScrollArea>
        ) : null}
        <Composer sessionId={session ?? null} actions={actions} quick={verdict !== undefined} />
      </div>
    </div>
  )
}
