import { createContext, useContext } from "react"
import type { SpeechLanguage } from "@/entities/speech"

export const SpeechLanguageContext = createContext<SpeechLanguage>("ru")

export function useSpeechLanguage(): SpeechLanguage {
  return useContext(SpeechLanguageContext)
}
