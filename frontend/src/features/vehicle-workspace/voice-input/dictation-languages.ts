import type { SpeechLanguage } from "@/entities/speech"

export const DICTATION_LANGUAGES = ["ru-RU", "uz-UZ", "kk-KZ", "ky-KG", "hi-IN"] as const

export type DictationLanguage = (typeof DICTATION_LANGUAGES)[number]

export const DICTATION_CODE: Readonly<Record<DictationLanguage, SpeechLanguage>> = {
  "ru-RU": "ru",
  "uz-UZ": "uz",
  "kk-KZ": "kk",
  "ky-KG": "ky",
  "hi-IN": "hi",
}
