import type { SpeechLanguage } from "@/entities/speech"
import type { MessageKey } from "@/shared/i18n"

export const DICTATION_LANGUAGES = ["ru-RU", "uz-UZ", "kk-KZ", "ky-KG"] as const

export type DictationLanguage = (typeof DICTATION_LANGUAGES)[number]

export const DICTATION_STORAGE_KEY = "app-dictation-language"

export const DICTATION_SHORT: Readonly<Record<DictationLanguage, MessageKey>> = {
  "ru-RU": "workspace:voice.short.ru",
  "uz-UZ": "workspace:voice.short.uz",
  "kk-KZ": "workspace:voice.short.kk",
  "ky-KG": "workspace:voice.short.ky",
}

export const DICTATION_CODE: Readonly<Record<DictationLanguage, SpeechLanguage>> = {
  "ru-RU": "ru",
  "uz-UZ": "uz",
  "kk-KZ": "kk",
  "ky-KG": "ky",
}
