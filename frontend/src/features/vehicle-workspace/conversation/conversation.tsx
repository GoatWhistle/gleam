import { Fragment, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react"
import type { Message, VehicleDetail } from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { prefersReducedMotion } from "@/shared/motion"
import { EmptyState } from "@/shared/ui"
import type { AutoSpeak } from "../chat-panel/use-voice-reply"
import { MessageItem } from "../message-item/message-item"
import { AutoSpeakContext, ContinuedContext } from "../message-shell/message-shell"
import { PendingItems } from "../pending-items/pending-items"
import type { ChatActions } from "../use-chat-actions"
import styles from "./conversation.module.css"

export interface ConversationInsert {
  readonly after: number
  readonly node: ReactNode
}

interface ConversationProps {
  readonly vehicle: VehicleDetail
  readonly actions: ChatActions
  readonly insert?: ConversationInsert | undefined
  readonly checkedAt?: string | undefined
  readonly reveal?: Reveal | undefined
  readonly autoSpeak?: AutoSpeak | undefined
}

export interface Reveal {
  readonly target: string
  readonly key: number
}

function busy(actions: ChatActions): number {
  return Object.values(actions.progress).filter(
    (progress) => progress?.status === "pending" || progress?.status === "error",
  ).length
}

function dayOf(message: Message): string {
  return new Date(message.created_at).toDateString()
}

function startsDay(messages: readonly Message[], index: number): boolean {
  const previous = messages[index - 1]
  const current = messages[index]
  return current !== undefined && (previous === undefined || dayOf(previous) !== dayOf(current))
}

const MINUTE_MS = 60_000

function minuteOf(message: Message): number {
  return Math.floor(Date.parse(message.created_at) / MINUTE_MS)
}

function continues(messages: readonly Message[], index: number, insertAfter?: number): boolean {
  const previous = messages[index - 1]
  const current = messages[index]
  if (previous === undefined || current === undefined || insertAfter === index) return false
  if (previous.role === "technician" || current.role === "technician") return false
  if (previous.diagnosis !== null) return false
  return minuteOf(previous) === minuteOf(current)
}

export function Conversation({
  vehicle,
  actions,
  insert,
  checkedAt,
  reveal,
  autoSpeak,
}: ConversationProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const [initial] = useState(() => new Set(vehicle.messages.map((message) => message.id)))
  const list = useRef<HTMLOListElement>(null)
  const pending = busy(actions)
  const count = vehicle.messages.length + pending + (insert === undefined ? 0 : 1)
  const seen = useRef(count)
  useLayoutEffect(() => {
    list.current?.lastElementChild?.scrollIntoView({ block: "end" })
  }, [])
  useEffect(() => {
    if (count <= seen.current) {
      seen.current = count
      return
    }
    seen.current = count
    const last = list.current?.lastElementChild
    last?.scrollIntoView({
      block: "nearest",
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    })
  }, [count])
  useEffect(() => {
    if (reveal === undefined) return
    list.current?.querySelector(`[data-anchor="${reveal.target}"]`)?.scrollIntoView({
      block: "start",
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    })
  }, [reveal])
  if (vehicle.messages.length === 0 && pending === 0 && insert === undefined)
    return (
      <EmptyState
        size="compact"
        icon="diagnosis"
        title={
          checkedAt === undefined
            ? t("workspace:empty.title")
            : t("workspace:empty.recorded", { date: format.day(checkedAt) })
        }
        description={checkedAt === undefined ? undefined : t("workspace:empty.description")}
      />
    )
  return (
    <ol
      ref={list}
      className={styles.list}
      aria-label={t("workspace:conversation")}
      aria-live="polite"
      aria-relevant="additions"
    >
      {insert?.after === 0 ? insert.node : null}
      {vehicle.messages.map((message, index) => (
        <Fragment key={message.id}>
          {startsDay(vehicle.messages, index) ? (
            <li className={styles.day}>
              <time dateTime={message.created_at}>{format.day(message.created_at)}</time>
            </li>
          ) : null}
          <ContinuedContext value={continues(vehicle.messages, index, insert?.after)}>
            <AutoSpeakContext value={autoSpeak?.id === message.id ? autoSpeak.claim : null}>
              <MessageItem
                message={message}
                vehicle={vehicle}
                actions={actions}
                fresh={!initial.has(message.id)}
              />
            </AutoSpeakContext>
          </ContinuedContext>
          {insert !== undefined && insert.after === index + 1 ? insert.node : null}
        </Fragment>
      ))}
      <PendingItems vehicle={vehicle} actions={actions} />
    </ol>
  )
}
