import { useEffect, useRef } from "react"
import { Link } from "react-router"
import { useSendMessage, type VehicleDetail } from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { Button, EmptyState, Icon } from "@/shared/ui"
import { BrandLogo } from "@/shared/ui/brand/brand-logo"
import { ScrollArea } from "@/shared/ui/layout/scroll-area/scroll-area"
import { useVehicleDraft } from "../use-vehicle-draft"
import styles from "./conversation.module.css"

interface ConversationProps {
  readonly id: string
  readonly vehicle: VehicleDetail | undefined
}

export function Conversation({ id, vehicle }: ConversationProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const draft = useVehicleDraft(id, "chat", "")
  const mutation = useSendMessage(id)
  const field = useRef<HTMLTextAreaElement>(null)
  const history = useRef<HTMLDivElement>(null)
  const lastMessage = vehicle?.messages.at(-1)?.id
  useEffect(() => {
    if (lastMessage && history.current) history.current.scrollTop = history.current.scrollHeight
  }, [lastMessage])
  const canSend = Boolean(vehicle && draft.text.trim() && !mutation.isPending)
  async function send() {
    if (!canSend) return
    try {
      await mutation.mutateAsync(draft.text.trim())
      draft.update(null)
      field.current?.focus()
    } catch {
      field.current?.focus()
    }
  }
  return (
    <div className={styles.conversation}>
      {vehicle && vehicle.messages.length === 0 ? (
        <EmptyState
          title={t("vehicle:chat.empty")}
          icon="chat"
          description={t("vehicle:chat.first")}
        />
      ) : null}
      {vehicle && vehicle.messages.length > 0 ? (
        <ScrollArea
          ref={history}
          className={styles.scroll}
          role="region"
          aria-label={t("vehicle:panels.chat")}
          tabIndex={0}
        >
          <ol
            className={styles.history}
            aria-label={t("vehicle:panels.chat")}
            aria-live="polite"
            aria-relevant="additions"
          >
            {vehicle.messages.map((message) => (
              <li key={message.id} data-author={message.role} className={styles.message}>
                {message.role === "gleam" ? (
                  <span className={styles.author}>
                    <span className="visually-hidden">{t("common:app.name")}</span>
                    <BrandLogo />
                  </span>
                ) : (
                  <span className="visually-hidden">{t("vehicle:chat.technician")}</span>
                )}
                <p>{message.text}</p>
                <time dateTime={message.created_at} title={format.dateTime(message.created_at)}>
                  {format.time(message.created_at)}
                </time>
              </li>
            ))}
          </ol>
        </ScrollArea>
      ) : null}
      <form
        className={styles.composer}
        onSubmit={(event) => {
          event.preventDefault()
          void send()
        }}
      >
        <Link
          viewTransition
          className={styles.camera}
          to={id ? `/vehicles/${encodeURIComponent(id)}/camera` : "/inspection"}
          title={t("vehicle:chat.camera")}
          aria-label={t("vehicle:chat.camera")}
        >
          <Icon name="camera" />
        </Link>
        <textarea
          ref={field}
          maxLength={4000}
          rows={1}
          disabled={!id}
          className={styles.input}
          value={draft.text}
          readOnly={mutation.isPending}
          aria-label={t("vehicle:chat.note")}
          placeholder={t(id ? "vehicle:chat.placeholder" : "vehicle:select.field")}
          onChange={(event) => draft.update(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing &&
              canSend
            ) {
              event.preventDefault()
              void send()
            }
          }}
        />
        <Button
          type="submit"
          className={styles.send}
          disabled={!canSend && !mutation.isPending}
          pending={mutation.isPending}
          aria-label={t("vehicle:chat.send")}
          title={t("vehicle:chat.send")}
        >
          <Icon name="send" size="sm" />
        </Button>
      </form>
      {mutation.isError ? (
        <p className={styles.error} role="alert">
          {t("vehicle:chat.failed")}
        </p>
      ) : null}
    </div>
  )
}
