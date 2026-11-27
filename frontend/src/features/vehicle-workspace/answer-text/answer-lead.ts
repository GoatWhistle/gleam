import { answerSegments, unwrapReferences } from "./answer-segments"

const SENTENCE_END = /[.!?…](?=\s+[\p{Lu}«(]|\s*$)/u

export function splitLead(text: string, names: readonly string[] = []): readonly [string, string] {
  const trimmed = text.trim()
  let masked = trimmed
  for (const name of names)
    if (name !== "") masked = masked.replaceAll(name, "x".repeat(name.length))
  const match = SENTENCE_END.exec(masked)
  if (match === null) return [trimmed, ""]
  const end = match.index + 1
  return [trimmed.slice(0, end).trim(), trimmed.slice(end).trim()]
}

export function leadSentence(text: string): string {
  return splitLead(text)[0]
}

export function plainText(text: string, manuals: readonly string[], pageWord: string): string {
  return unwrapReferences(answerSegments(text, manuals, pageWord, []))
    .filter((segment) => segment.kind !== "page")
    .map((segment) => segment.text)
    .join("")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim()
}
