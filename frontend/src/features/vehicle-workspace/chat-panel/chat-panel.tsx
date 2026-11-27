import { useRef, useState } from "react"
import { useSelectedCheck, type VehicleDetail, verdictMessage } from "@/entities/vehicle"
import { useStoredChoice } from "@/shared/hooks"
import { useLocale, useTranslation } from "@/shared/i18n"
import { Banner, Chip, ScrollArea } from "@/shared/ui"
import { Composer } from "../composer/composer"
import { Conversation, type ConversationInsert, type Reveal } from "../conversation/conversation"
import { CHART_ANCHOR, DeviationMessage } from "../deviation-message/deviation-message"
import { useChatActions } from "../use-chat-actions"
import { verdictAnchor } from "../verdict-message/verdict-message"
import {
  DICTATION_CODE,
  DICTATION_LANGUAGES,
  DICTATION_STORAGE_KEY,
  type DictationLanguage,
} from "../voice-input/dictation-languages"
import { SpeechLanguageContext } from "../voice-input/speech-language"
import styles from "./chat-panel.module.css"
import { useStickToBottom } from "./use-stick-to-bottom"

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
  const [reveal, setReveal] = useState<Reveal>()
  const feed = useRef<HTMLDivElement>(null)
  const feedBody = useRef<HTMLDivElement>(null)
  useStickToBottom(feed, feedBody)
  const { locale, setLocale } = useLocale()
  const [stored, setStored] = useStoredChoice(DICTATION_STORAGE_KEY, DICTATION_LANGUAGES, "ru-RU")
  const language = DICTATION_LANGUAGES.find((item) => DICTATION_CODE[item] === locale) ?? stored
  const chooseLanguage = (next: DictationLanguage) => {
    setStored(next)
    setLocale(DICTATION_CODE[next])
  }
  const show = (target: string) => setReveal((last) => ({ target, key: (last?.key ?? 0) + 1 }))
  const request = () => {
    if (session === undefined || diagnosing) return
    if (verdict === undefined) actions.requestDiagnosis(session)
    else show(verdictAnchor(session))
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
  const canDiagnose = session !== undefined
  const canChart = vehicle.checks.length > 0
  const showChart = () => {
    setChart({ vehicle: vehicle.vehicle_id, after: vehicle.messages.length })
    show(CHART_ANCHOR)
  }
  return (
    <SpeechLanguageContext value={DICTATION_CODE[language]}>
      <div className={styles.panel}>
        {selected === undefined ? (
          <Banner tone="info" icon="info">
            {t("workspace:picker.none")}
          </Banner>
        ) : null}
        <ScrollArea ref={feed} className={styles.feed}>
          <div ref={feedBody}>
            <Conversation
              vehicle={vehicle}
              actions={actions}
              insert={insert}
              checkedAt={selected?.checked_at}
              reveal={reveal}
            />
          </div>
        </ScrollArea>
        <div className={styles.dock}>
          <Composer
            sessionId={session ?? null}
            actions={actions}
            quick={verdict !== undefined}
            language={language}
            onLanguage={chooseLanguage}
            starters={
              canDiagnose || canChart ? (
                <>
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
                </>
              ) : undefined
            }
          />
        </div>
      </div>
    </SpeechLanguageContext>
  )
}
