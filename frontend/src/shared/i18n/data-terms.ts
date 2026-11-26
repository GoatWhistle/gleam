import type { MessageKey } from "./i18next"
import { i18n } from "./instance"
import type { Locale } from "./locale"
import { NAMESPACES } from "./resources"

export const DATA_LANGUAGE: Locale = "ru"

function normalized(value: string): string {
  return value.trim().toLocaleLowerCase(DATA_LANGUAGE).replace(/\s+/g, " ")
}

export function matchDataTerm<Term extends string>(
  terms: Readonly<Record<Term, MessageKey>>,
  value: string,
): Term | null {
  const wanted = normalized(value)
  const entries = Object.entries(terms) as [Term, MessageKey][]
  const found = entries.find(
    ([, key]) => normalized(i18n.t(key, { lng: DATA_LANGUAGE, ns: NAMESPACES })) === wanted,
  )
  return found === undefined ? null : found[0]
}

export function dataPhrase(key: MessageKey): string {
  return i18n.t(key, { lng: DATA_LANGUAGE, ns: NAMESPACES })
}
