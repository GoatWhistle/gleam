import { useMutation, useQueryClient } from "@tanstack/react-query"
import { api, unwrap } from "@/shared/api"
import { vehicleKeys, vehiclePath } from "./vehicle.queries"
import type { Message, VehicleDetail } from "./vehicle.types"

export const vehicleMutationKeys = {
  diagnosis: (id: string) => ["vehicle-diagnosis", id] as const,
  explanation: (id: string) => ["vehicle-explanation", id] as const,
  question: (id: string) => ["vehicle-question", id] as const,
  draft: (id: string) => ["vehicle-ticket-draft", id] as const,
  ticket: (id: string) => ["vehicle-ticket", id] as const,
}

export interface QuestionInput {
  readonly text: string
  readonly session_id: string | null
}

export interface TicketInput {
  readonly draft_id: string
  readonly acknowledged_warning: boolean
}

const checkPath = (id: string, sessionId: string) => ({
  path: { vehicle_id: id, session_id: sessionId },
})

function useRefresh(id: string) {
  const client = useQueryClient()
  return (message?: Message) => {
    if (message !== undefined)
      client.setQueryData<VehicleDetail>(vehicleKeys.detail(id), (vehicle) =>
        vehicle === undefined ? vehicle : { ...vehicle, messages: [...vehicle.messages, message] },
      )
    return Promise.all([
      client.invalidateQueries({ queryKey: vehicleKeys.detail(id) }),
      client.invalidateQueries({ queryKey: vehicleKeys.garage, exact: true }),
    ])
  }
}

export function useRequestDiagnosis(id: string) {
  const refresh = useRefresh(id)
  return useMutation({
    mutationKey: vehicleMutationKeys.diagnosis(id),
    mutationFn: (sessionId: string) =>
      unwrap(
        api.POST("/api/v1/vehicles/{vehicle_id}/checks/{session_id}/diagnosis", {
          params: checkPath(id, sessionId),
        }),
      ),
    onSuccess: (message) => refresh(message),
  })
}

export function useRequestExplanation(id: string) {
  const refresh = useRefresh(id)
  return useMutation({
    mutationKey: vehicleMutationKeys.explanation(id),
    mutationFn: (sessionId: string) =>
      unwrap(
        api.POST("/api/v1/vehicles/{vehicle_id}/checks/{session_id}/explanation", {
          params: checkPath(id, sessionId),
        }),
      ),
    onSuccess: (message) => refresh(message),
  })
}

export function useAskAgent(id: string) {
  const refresh = useRefresh(id)
  return useMutation({
    mutationKey: vehicleMutationKeys.question(id),
    mutationFn: (input: QuestionInput) =>
      unwrap(
        api.POST("/api/v1/vehicles/{vehicle_id}/messages", {
          params: vehiclePath(id),
          body: { text: input.text, session_id: input.session_id },
        }),
      ),
    onSuccess: () => refresh(),
  })
}

export function useDraftTicket(id: string) {
  const refresh = useRefresh(id)
  return useMutation({
    mutationKey: vehicleMutationKeys.draft(id),
    mutationFn: (sessionId: string) =>
      unwrap(
        api.POST("/api/v1/vehicles/{vehicle_id}/ticket-draft", {
          params: vehiclePath(id),
          body: { session_id: sessionId },
        }),
      ),
    onSuccess: () => refresh(),
  })
}

export function useSubmitTicket(id: string) {
  const refresh = useRefresh(id)
  return useMutation({
    mutationKey: vehicleMutationKeys.ticket(id),
    mutationFn: (input: TicketInput) =>
      unwrap(
        api.POST("/api/v1/vehicles/{vehicle_id}/tickets", {
          params: vehiclePath(id),
          body: { draft_id: input.draft_id, acknowledged_warning: input.acknowledged_warning },
        }),
      ),
    onSuccess: () => refresh(),
  })
}
