import { useEffect, useState } from "react"
import {
  type DraftResult,
  needsAcknowledgement,
  type Ticket,
  type TicketDraft,
  useDraftTicket,
  useSubmitTicket,
  type VehicleDetail,
} from "@/entities/vehicle"
import { useLatched } from "@/shared/motion"

function savedDraft(vehicle: VehicleDetail | undefined, sessionId: string | undefined) {
  const stored = vehicle?.ticket_draft ?? null
  return stored !== null && stored.session_id === sessionId ? stored : null
}

function pickDraft(saved: TicketDraft | null, result: DraftResult | undefined) {
  if (saved !== null) return saved
  return result?.kind === "draft" ? result.draft : null
}

function sentTicket(
  vehicle: VehicleDetail | undefined,
  draft: TicketDraft | null,
  submitted: Ticket | undefined,
): Ticket | undefined {
  if (draft === null) return undefined
  const known = vehicle?.tickets.find((item) => item.draft_id === draft.id)
  return known ?? (submitted?.draft_id === draft.id ? submitted : undefined)
}

function earlierTickets(
  vehicle: VehicleDetail | undefined,
  sessionId: string | undefined,
  draft: TicketDraft | null,
) {
  return (vehicle?.tickets ?? []).filter(
    (item) => item.session_id === sessionId && item.draft_id !== draft?.id,
  )
}

function sameSession(draft: TicketDraft | null, sessionId: string | undefined) {
  return draft !== null && draft.session_id === sessionId ? draft : null
}

export function useTicketFlow(
  vehicleId: string,
  vehicle: VehicleDetail | undefined,
  sessionId: string | undefined,
  open: boolean,
) {
  const request = useDraftTicket(vehicleId)
  const submit = useSubmitTicket(vehicleId)
  const [acknowledged, setAcknowledged] = useState<string | null>(null)
  const mine = request.variables === sessionId
  const result = mine ? request.data : undefined
  const fresh = pickDraft(savedDraft(vehicle, sessionId), result)
  const kept = useLatched(fresh, fresh !== null)
  const draft = sameSession(kept, sessionId)
  const ticket = sentTicket(vehicle, draft, submit.data)
  const earlier = earlierTickets(vehicle, sessionId, draft)
  const ready = open && vehicle !== undefined && sessionId !== undefined
  const automatic = ready && draft === null && !(mine && !request.isIdle)
  const needsDraft = automatic && earlier.length === 0
  const { mutate } = request
  useEffect(() => {
    if (needsDraft && sessionId !== undefined) mutate(sessionId)
  }, [needsDraft, sessionId, mutate])
  const warned = draft !== null && needsAcknowledgement(draft)
  const confirmed = draft !== null && acknowledged === draft.id
  return {
    draft,
    earlier,
    offerDraft: automatic && earlier.length > 0,
    refusal: result?.kind === "refusal" ? result : null,
    ticket,
    preparing: mine && request.isPending,
    preparedAt: request.submittedAt,
    draftError: mine && request.isError ? request.error : null,
    requestDraft: () => {
      if (sessionId !== undefined) mutate(sessionId)
    },
    warned,
    confirmed,
    acknowledge: (value: boolean) => setAcknowledged(value && draft !== null ? draft.id : null),
    canSend: draft !== null && ticket === undefined && (!warned || confirmed),
    sending: submit.isPending,
    sendError: submit.isError ? submit.error : null,
    send: () => {
      if (draft !== null) submit.mutate({ draft_id: draft.id, acknowledged_warning: confirmed })
    },
  }
}

export type TicketFlow = ReturnType<typeof useTicketFlow>
