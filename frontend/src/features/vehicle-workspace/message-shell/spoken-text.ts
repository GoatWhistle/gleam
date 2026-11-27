const SENTENCE_END = /[.!?]$/

export function spokenText(parts: readonly (string | null | undefined)[]): string {
  return parts
    .map((part) => part?.trim() ?? "")
    .filter((part) => part !== "")
    .map((part) => (SENTENCE_END.test(part) ? part : `${part}.`))
    .join(" ")
}
