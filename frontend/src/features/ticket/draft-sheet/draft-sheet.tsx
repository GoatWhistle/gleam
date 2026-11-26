import { useState } from "react"
import { CitationChip, SourceDialog, type SourceRef } from "@/entities/manual"
import {
  FaultCode,
  type Reference,
  type TicketDraft,
  URGENCY_ICON,
  URGENCY_LABEL,
  URGENCY_MEANING,
  URGENCY_TONE,
  urgencyReasonText,
  type VehicleDetail,
} from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { Banner, Checkbox, DataText, StatusBadge } from "@/shared/ui"
import type { TicketFlow } from "../use-ticket-flow"
import styles from "./draft-sheet.module.css"

interface DraftSheetProps {
  readonly draft: TicketDraft
  readonly vehicle: VehicleDetail
  readonly flow: TicketFlow
}

function referenceSource(vehicle: VehicleDetail, reference: Reference): SourceRef | null {
  const citations = vehicle.messages.flatMap((message) => message.citations)
  const same = citations.filter((item) => item.manual === reference.manual)
  const document = same[0]
  if (document === undefined) return null
  const page = same.find((item) => item.pdf_page === reference.pdf_page)
  return {
    manual: reference.manual,
    slug: document.slug,
    page: reference.pdf_page,
    quote: page?.quote,
  }
}

export function DraftSheet({ draft, vehicle, flow }: DraftSheetProps) {
  const { t } = useTranslation()
  const [source, setSource] = useState<SourceRef | null>(null)
  const reasons = draft.urgency_reasons.flatMap((reason) => {
    const key = urgencyReasonText(reason)
    return key === null ? [] : [{ reason, text: t(key) }]
  })
  return (
    <div className={styles.sheet}>
      {flow.ticket === undefined ? <p className={styles.review}>{t("ticket:review")}</p> : null}
      <section className={styles.block}>
        <p className={styles.label}>{t("ticket:conclusion")}</p>
        <FaultCode code={draft.anomaly_type} title={null} />
        <DataText as="p">{draft.conclusion}</DataText>
      </section>
      <section className={styles.block}>
        <p className={styles.label}>{t("ticket:urgency")}</p>
        <StatusBadge tone={URGENCY_TONE[draft.urgency]} icon={URGENCY_ICON[draft.urgency]}>
          {t("ticket:urgencyValue", { level: t(URGENCY_LABEL[draft.urgency]) })}
        </StatusBadge>
        <p className={styles.meaning}>{t(URGENCY_MEANING[draft.urgency])}</p>
        {reasons.length > 0 ? (
          <ul className={styles.reasons} aria-label={t("ticket:reasons")}>
            {reasons.map((item) => (
              <li key={item.reason}>{item.text}</li>
            ))}
          </ul>
        ) : null}
      </section>
      <section className={styles.block}>
        <p className={styles.label}>{t("ticket:operations")}</p>
        <DataText as="div" tagged={false}>
          <ol className={styles.operations}>
            {draft.operations.map((operation, index) => (
              <li key={`${index.toString()}-${operation}`}>{operation}</li>
            ))}
          </ol>
        </DataText>
      </section>
      <section className={styles.block}>
        <p className={styles.label}>{t("ticket:parts")}</p>
        {draft.spare_parts.length === 0 ? (
          <p className={styles.meaning}>{t("ticket:noParts")}</p>
        ) : (
          <DataText as="div" tagged={false}>
            <ul className={styles.parts}>
              {draft.spare_parts.map((part) => (
                <li key={part}>{part}</li>
              ))}
            </ul>
          </DataText>
        )}
      </section>
      <section className={styles.block}>
        <p className={styles.label}>{t("ticket:references")}</p>
        <ul className={styles.chips}>
          {draft.references.map((reference) => {
            const target = referenceSource(vehicle, reference)
            return (
              <li key={`${reference.manual}-${reference.pdf_page.toString()}`}>
                <CitationChip
                  manual={reference.manual}
                  page={reference.pdf_page}
                  onOpen={target === null ? undefined : () => setSource(target)}
                />
              </li>
            )
          })}
        </ul>
      </section>
      {flow.warned && flow.ticket === undefined ? (
        <Banner tone="warning" icon="alert" title={t("ticket:warning")}>
          <Checkbox checked={flow.confirmed} onChange={flow.acknowledge}>
            {t("ticket:acknowledge")}
          </Checkbox>
          {flow.confirmed ? null : <p>{t("ticket:acknowledgeHint")}</p>}
        </Banner>
      ) : null}
      <SourceDialog source={source} onClose={() => setSource(null)} />
    </div>
  )
}
