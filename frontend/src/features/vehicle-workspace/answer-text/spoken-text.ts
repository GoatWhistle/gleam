import { answerSegments, unwrapReferences } from "./answer-segments"

const LEAD = /^(.+?[.!?…])(?=\s+[\p{Lu}«(]|\s*$)/su

export function leadSentence(text: string): string {
  const trimmed = text.trim()
  return LEAD.exec(trimmed)?.[1] ?? trimmed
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
