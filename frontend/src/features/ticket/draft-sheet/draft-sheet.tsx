import { useState } from "react"
import { CitationChip, SourceDialog, type SourceRef } from "@/entities/manual"
import {
  FaultCode,
  type Reference,
  type TicketDraft,
  URGENCY_LABEL,
  UrgencySummary,
  type VehicleDetail,
} from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { Banner, Checkbox, DataTag, DataText } from "@/shared/ui"
import { UrgencyChoice } from "../urgency-choice/urgency-choice"
import type { TicketFlow } from "../use-ticket-flow"
import styles from "./draft-sheet.module.css"

interface DraftSheetProps {
  readonly draft: TicketDraft
  readonly vehicle: VehicleDetail
  readonly flow: TicketFlow
}

function referenceSource(vehicle: VehicleDetail, reference: Reference): SourceRef {
  const cited = vehicle.messages
    .flatMap((message) => message.citations)
    .find((item) => item.slug === reference.slug && item.pdf_page === reference.pdf_page)
  return {
    manual: reference.manual,
    slug: reference.slug,
    page: reference.pdf_page,
    quote: cited?.quote,
  }
}

export function DraftSheet({ draft, vehicle, flow }: DraftSheetProps) {
  const { t } = useTranslation()
  const [source, setSource] = useState<SourceRef | null>(null)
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
        {flow.ticket === undefined ? (
          <UrgencyChoice
            draft={draft}
            value={flow.urgency ?? draft.urgency}
            onChange={flow.chooseUrgency}
          />
        ) : (
          <UrgencySummary
            level={flow.ticket.urgency}
            reasons={flow.ticket.urgency === draft.urgency ? draft.urgency_reasons : []}
            title={t("ticket:urgencyValue", { level: t(URGENCY_LABEL[flow.ticket.urgency]) })}
            reasonsLabel={t("ticket:reasons")}
          />
        )}
      </section>
      <section className={styles.block}>
        <p className={styles.label}>
          {t("ticket:operations")}
          <DataTag />
        </p>
        <DataText as="div" tagged={false}>
          <ol className={styles.operations}>
            {draft.operations.map((operation, index) => (
              <li key={`${index.toString()}-${operation}`}>{operation}</li>
            ))}
          </ol>
        </DataText>
      </section>
      <section className={styles.block}>
        <p className={styles.label}>
          {t("ticket:parts")}
          {draft.spare_parts.length === 0 ? null : <DataTag />}
        </p>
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
              <li key={`${reference.slug}-${reference.pdf_page.toString()}`}>
                <CitationChip
                  manual={reference.manual}
                  page={reference.pdf_page}
                  onOpen={() => setSource(target)}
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
