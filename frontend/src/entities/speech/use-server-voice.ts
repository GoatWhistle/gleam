import { useQueryClient } from "@tanstack/react-query"
import { useMemo } from "react"
import { api, type components, unwrap } from "@/shared/api"
import type { ServerVoice } from "@/shared/hooks"
import { speechKeys, useSpeechStatus } from "./speech.queries"

export type VoiceLanguage = components["schemas"]["VoiceLanguage"]

const AUDIO_CACHE_MS = 10 * 60 * 1000

export function useServerVoice(): ServerVoice | null {
  const voices = useSpeechStatus().data?.voices
  const client = useQueryClient()
  return useMemo(() => {
    if (voices === undefined || voices.length === 0) return null
    return {
      languages: voices,
      load: (text: string, language: string) => {
        const voice = voices.find((item) => item === language)
        if (voice === undefined) return Promise.reject(new Error(`No voice for ${language}`))
        return client.fetchQuery({
          queryKey: speechKeys.synthesis(voice, text),
          queryFn: ({ signal }) =>
            unwrap(
              api.POST("/api/v1/speech/synthesis", {
                body: { text, language: voice },
                parseAs: "blob",
                signal,
              }),
            ),
          staleTime: Number.POSITIVE_INFINITY,
          gcTime: AUDIO_CACHE_MS,
        })
      },
    }
  }, [voices, client])
}
