import {
  isAnomaly,
  type QuestionInput,
  useAskAgent,
  useLatestMutation,
  useRequestDiagnosis,
  useRequestExplanation,
  vehicleMutationKeys,
} from "@/entities/vehicle"

export function useChatActions(vehicleId: string) {
  const diagnosis = useRequestDiagnosis(vehicleId)
  const explanation = useRequestExplanation(vehicleId)
  const question = useAskAgent(vehicleId)
  const progress = {
    diagnosis: useLatestMutation<string>(vehicleMutationKeys.diagnosis(vehicleId)),
    explanation: useLatestMutation<string>(vehicleMutationKeys.explanation(vehicleId)),
    question: useLatestMutation<QuestionInput>(vehicleMutationKeys.question(vehicleId)),
  }
  function explain(sessionId: string) {
    explanation.mutate(sessionId)
  }
  function requestDiagnosis(sessionId: string) {
    diagnosis.mutate(sessionId, {
      onSuccess: (message) => {
        if (message.diagnosis !== null && isAnomaly(message.diagnosis)) explain(sessionId)
      },
    })
  }
  function ask(input: QuestionInput) {
    return question.mutateAsync(input)
  }
  return { progress, requestDiagnosis, explain, ask }
}

export type ChatActions = ReturnType<typeof useChatActions>
