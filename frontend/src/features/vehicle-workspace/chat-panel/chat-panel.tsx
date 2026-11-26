import { useSelectedCheck, type VehicleDetail, verdictMessage } from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { Banner, Button, Card } from "@/shared/ui"
import { CheckPicker } from "../check-picker/check-picker"
import { Composer } from "../composer/composer"
import { Conversation } from "../conversation/conversation"
import { useChatActions } from "../use-chat-actions"
import styles from "./chat-panel.module.css"

interface ChatPanelProps {
  readonly vehicle: VehicleDetail
}

export function ChatPanel({ vehicle }: ChatPanelProps) {
  const { t } = useTranslation()
  const { selected, select } = useSelectedCheck(vehicle.checks)
  const actions = useChatActions(vehicle.vehicle_id)
  const session = selected?.session_id
  const verdict = verdictMessage(vehicle.messages, session)
  const diagnosing = actions.progress.diagnosis?.status === "pending"
  const request = () => {
    if (session !== undefined) actions.requestDiagnosis(session)
  }
  return (
    <div className={styles.panel}>
      <Card
        variant="plain"
        title={t("workspace:picker.title")}
        actions={
          verdict === undefined ? undefined : (
            <Button
              variant="ghost"
              size="compact"
              icon="refresh"
              pending={diagnosing}
              onClick={request}
            >
              {t("workspace:diagnoseAgain")}
            </Button>
          )
        }
      >
        {selected === undefined ? (
          <Banner tone="info" icon="info">
            {t("workspace:picker.none")}
          </Banner>
        ) : (
          <CheckPicker checks={vehicle.checks} selected={selected.session_id} onSelect={select} />
        )}
      </Card>
      <Conversation vehicle={vehicle} actions={actions} />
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
