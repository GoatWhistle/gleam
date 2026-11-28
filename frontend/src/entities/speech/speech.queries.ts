import { useMutation, useQuery } from "@tanstack/react-query"
import { api, type components, unwrap } from "@/shared/api"

export type SpeechLanguage = components["schemas"]["DictationLanguage"]
export type SpeechTranscript = components["schemas"]["SpeechTranscript"]

export interface TranscriptionInput {
  readonly wav: Blob
  readonly language: SpeechLanguage
}

export const speechKeys = {
  status: ["speech-status"] as const,
  transcription: ["speech-transcription"] as const,
  synthesis: (language: string, text: string) => ["speech-synthesis", language, text] as const,
}

export function useSpeechStatus() {
  return useQuery({
    queryKey: speechKeys.status,
    queryFn: ({ signal }) => unwrap(api.GET("/api/v1/speech", { signal })),
    staleTime: Number.POSITIVE_INFINITY,
  })
}

export function useTranscription() {
  return useMutation({
    mutationKey: speechKeys.transcription,
    mutationFn: ({ wav, language }: TranscriptionInput) =>
      unwrap(
        api.POST("/api/v1/speech/transcriptions", {
          params: { query: { language } },
          body: "",
          bodySerializer: () => wav,
          headers: { "Content-Type": "audio/wav" },
        }),
      ),
  })
}
