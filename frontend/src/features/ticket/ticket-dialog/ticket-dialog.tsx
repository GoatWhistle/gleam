import { useEffect, useState } from "react"
import { refusalText, useSelectedCheck, useVehicle } from "@/entities/vehicle"
import { useMediaQuery } from "@/shared/hooks"
import { RichMessage, useErrorText, useFormatters, useTranslation } from "@/shared/i18n"
import {
  Banner,
  Button,
  CopyButton,
  DataText,
  Dialog,
  ErrorState,
  MonoText,
  Toast,
  WaitingNote,
} from "@/shared/ui"
import { DraftSheet } from "../draft-sheet/draft-sheet"
import { type TicketFlow, useTicketFlow } from "../use-ticket-flow"
import styles from "./ticket-dialog.module.css"
import { useTicketClose } from "./use-ticket-close"

interface TicketDialogProps {
  readonly vehicleId: string
  readonly open: boolean
}

function Refusal({ refusal }: { readonly refusal: NonNullable<TicketFlow["refusal"]> }) {
  const { t } = useTranslation()
  const recommendation = refusal.recommendation ?? ""
  return (
    <div className={styles.refusal}>
      <Banner tone="warning" icon="alert" title={t("ticket:refusal")}>
        <p>{t(refusalText(refusal.reason))}</p>
      </Banner>
      {recommendation === "" ? null : (
        <section className={styles.recommendation}>
          <p className={styles.label}>{t("ticket:recommendation")}</p>
          <DataText as="p" className={styles.text}>
            {recommendation}
          </DataText>
          <CopyButton text={recommendation} />
        </section>
      )}
    </div>
  )
}

function Footer({ flow, onClose }: { readonly flow: TicketFlow; readonly onClose: () => void }) {
  const { t } = useTranslation()
  return (
    <>
      <Button variant="secondary" icon="back" onClick={onClose} className={styles.back}>
        {t("ticket:back")}
      </Button>
      {flow.draft !== null && flow.ticket === undefined ? (
        <Button
          icon="send"
          className={styles.send}
          disabled={!flow.canSend && !flow.sending}
          pending={flow.sending}
          onClick={flow.send}
        >
          {t("ticket:send")}
        </Button>
      ) : null}
    </>
  )
}

function footerFor(phone: boolean, flow: TicketFlow, onClose: () => void) {
  const sendable = flow.draft !== null && flow.ticket === undefined
  return phone && !sendable ? undefined : <Footer flow={flow} onClose={onClose} />
}

export function TicketDialog({ vehicleId, open }: TicketDialogProps) {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const format = useFormatters()
  const { data: vehicle } = useVehicle(vehicleId)
  const { selected } = useSelectedCheck(vehicle?.checks)
  const session = selected?.session_id
  const flow = useTicketFlow(vehicleId, vehicle, session, open)
  const [notice, setNotice] = useState<NonNullable<TicketFlow["ticket"]>>()
  const close = useTicketClose(vehicleId)
  const phone = useMediaQuery("(max-width: 47.99rem)")
  const sentTicket = flow.ticket
  useEffect(() => {
    if (sentTicket === undefined) return
    setNotice(sentTicket)
    close()
  }, [sentTicket, close])
  return (
    <>
      <Dialog
        open={open}
        layout="sheet"
        onClose={close}
        title={t("ticket:title")}
        description={
          session === undefined ? undefined : (
            <RichMessage
              messageKey="ticket:check"
              values={{ session }}
              parts={{ id: <MonoText /> }}
            />
          )
        }
        footer={footerFor(phone, flow, close)}
      >
        {session === undefined ? (
          <Banner tone="info" icon="info">
            {t("ticket:noCheck")}
          </Banner>
        ) : null}
        {flow.ticket === undefined ? null : (
          <div>
            <Banner
              tone="success"
              icon="success"
              live
              title={
                <RichMessage
                  messageKey="ticket:sent"
                  values={{ ticket: flow.ticket.ticket_id }}
                  parts={{ id: <MonoText /> }}
                />
              }
            >
              <p>{t("ticket:sentAt", { time: format.dateTime(flow.ticket.created_at) })}</p>
            </Banner>
          </div>
        )}
        {flow.earlier.length > 0 && flow.ticket === undefined ? (
          <Banner
            tone="info"
            icon="order"
            action={
              flow.offerDraft ? (
                <Button variant="secondary" size="compact" icon="plus" onClick={flow.requestDraft}>
                  {t("ticket:newDraft")}
                </Button>
              ) : undefined
            }
          >
            <p>
              {t("ticket:earlier", {
                tickets: format.list(flow.earlier.map((item) => item.ticket_id)),
              })}
            </p>
          </Banner>
        ) : null}
        {flow.preparing ? (
          <WaitingNote
            label={t("ticket:preparing")}
            hint={t("ticket:slow")}
            since={flow.preparedAt}
          />
        ) : null}
        {flow.draftError === null ? null : (
          <ErrorState
            icon="order"
            title={t("ticket:failed")}
            description={errorText(flow.draftError)}
            onRetry={flow.requestDraft}
          />
        )}
        {flow.refusal === null ? null : <Refusal refusal={flow.refusal} />}
        {flow.sendError === null ? null : (
          <Banner tone="danger" icon="alert" live title={t("ticket:sendFailed")}>
            <p>{errorText(flow.sendError)}</p>
          </Banner>
        )}
        {flow.draft === null || vehicle === undefined ? null : (
          <DraftSheet draft={flow.draft} vehicle={vehicle} flow={flow} />
        )}
      </Dialog>
      <Toast
        open={notice !== undefined}
        icon="success"
        title={
          notice === undefined ? null : (
            <RichMessage
              messageKey="ticket:sent"
              values={{ ticket: notice.ticket_id }}
              parts={{ id: <MonoText /> }}
            />
          )
        }
        onClose={() => setNotice(undefined)}
      >
        {notice === undefined ? null : (
          <p>{t("ticket:sentAt", { time: format.dateTime(notice.created_at) })}</p>
        )}
      </Toast>
    </>
  )
}
