import { type MutationStatus, useMutationState } from "@tanstack/react-query"

export interface MutationProgress<Variables> {
  readonly status: MutationStatus
  readonly variables: Variables | undefined
  readonly error: unknown
  readonly submittedAt: number
}

export function useLatestMutation<Variables>(
  mutationKey: readonly unknown[],
): MutationProgress<Variables> | undefined {
  const states = useMutationState({
    filters: { mutationKey },
    select: (mutation): MutationProgress<Variables> => ({
      status: mutation.state.status,
      variables: mutation.state.variables as Variables | undefined,
      error: mutation.state.error,
      submittedAt: mutation.state.submittedAt,
    }),
  })
  return states.at(-1)
}
