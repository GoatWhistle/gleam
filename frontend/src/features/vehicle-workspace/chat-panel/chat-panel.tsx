import { useRef, useState } from "react"
import { useNavigate } from "react-router"
import { useServerVoice } from "@/entities/speech"
import {
  allowsTicket,
  checkSearch,
  useSelectedCheck,
  type VehicleDetail,
  verdictMessage,
} from "@/entities/vehicle"
import { ServerVoiceContext } from "@/shared/hooks"
import { useLocale, useTranslation } from "@/shared/i18n"
import { Banner, Chip, ScrollArea } from "@/shared/ui"
import { Composer } from "../composer/composer"
import { Conversation, type ConversationInsert, type Reveal } from "../conversation/conversation"
import { CHART_ANCHOR, DeviationMessage } from "../deviation-message/deviation-message"
import { useChatActions } from "../use-chat-actions"
import { verdictAnchor } from "../verdict-message/verdict-message"
import { DICTATION_CODE, DICTATION_LANGUAGES } from "../voice-input/dictation-languages"
import { SpeechLanguageContext } from "../voice-input/speech-language"
import styles from "./chat-panel.module.css"
import { useInView } from "./use-in-view"
import { useStickToBottom } from "./use-stick-to-bottom"
import { useVoiceReply } from "./use-voice-reply"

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
  const [reveal, setReveal] = useState<Reveal>()
  const feed = useRef<HTMLDivElement>(null)
  const feedBody = useRef<HTMLDivElement>(null)
  useStickToBottom(feed, feedBody)
  const { locale } = useLocale()
  const language = DICTATION_LANGUAGES.find((item) => DICTATION_CODE[item] === locale) ?? "ru-RU"
  const voice = useServerVoice()
  const reply = useVoiceReply(vehicle.messages)
  const show = (target: string) => setReveal((last) => ({ target, key: (last?.key ?? 0) + 1 }))
  const request = () => {
    if (session === undefined || diagnosing) return
    if (verdict === undefined) actions.requestDiagnosis(session)
    else show(verdictAnchor(session))
  }
  const [chart, setChart] = useState<{ readonly vehicle: string; readonly after: number }>()
  const insert: ConversationInsert | undefined =
    chart?.vehicle === vehicle.vehicle_id
      ? { after: chart.after, node: <DeviationMessage checks={vehicle.checks} /> }
      : undefined
  const navigate = useNavigate()
  const canTicket =
    session !== undefined &&
    verdict?.diagnosis !== null &&
    verdict?.diagnosis !== undefined &&
    allowsTicket(verdict.diagnosis) &&
    !vehicle.tickets.some((ticket) => ticket.session_id === session)
  const cardTicket = useInView(
    canTicket ? `[data-anchor="${verdictAnchor(session)}"] a[href*="/order"]` : null,
  )
  const openTicket = () => {
    if (session === undefined) return
    const path = `/vehicles/${encodeURIComponent(vehicle.vehicle_id)}/order${checkSearch(session)}`
    void navigate(path, { viewTransition: true })
  }
  const canDiagnose = session !== undefined
  const canChart = vehicle.checks.length > 0
  const showChart = () => {
    setChart({ vehicle: vehicle.vehicle_id, after: vehicle.messages.length })
    show(CHART_ANCHOR)
  }
  return (
    <SpeechLanguageContext value={DICTATION_CODE[language]}>
      <ServerVoiceContext value={voice}>
        <div
          className={styles.panel}
          onWheel={(event) => {
            const scroller = feed.current
            const target = event.target as Node
            if (scroller === null || scroller.contains(target)) return
            if (target instanceof HTMLTextAreaElement) return
            scroller.scrollBy({ top: event.deltaY })
          }}
        >
          {selected === undefined ? (
            <Banner tone="info" icon="info">
              {t("workspace:picker.none")}
            </Banner>
          ) : null}
          <ScrollArea ref={feed} className={styles.feed}>
            <div ref={feedBody} className={styles.body}>
              <Conversation
                vehicle={vehicle}
                actions={actions}
                insert={insert}
                checkedAt={selected?.checked_at}
                reveal={reveal}
                autoSpeak={reply.autoSpeak}
              />
            </div>
          </ScrollArea>
          <div className={styles.dock}>
            <Composer
              sessionId={session ?? null}
              actions={actions}
              quick={verdict !== undefined}
              language={language}
              onAsk={reply.onAsk}
              lead={
                canTicket && !cardTicket ? (
                  <li>
                    <Chip icon="order" onClick={openTicket}>
                      {t("workspace:verdict.ticket")}
                    </Chip>
                  </li>
                ) : undefined
              }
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
      </ServerVoiceContext>
    </SpeechLanguageContext>
  )
}
