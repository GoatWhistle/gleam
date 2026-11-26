export type AnswerSegment =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "number"; readonly text: string }
  | { readonly kind: "value"; readonly text: string }
  | { readonly kind: "page"; readonly text: string; readonly manual: string; readonly page: number }

const VALUE_PATTERN = /(?<![\p{L}\d.,])\d+(?:[.,]\d+)*(?![\p{L}\d]|[.,]\d|\.\s+\p{Lu})/gu

function escapePattern(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function pagePattern(manuals: readonly string[], pageWord: string): RegExp | null {
  const names = [...new Set(manuals)].filter((name) => name !== "")
  if (names.length === 0 || pageWord === "") return null
  const alternatives = names
    .sort((left, right) => right.length - left.length)
    .map(escapePattern)
    .join("|")
  return new RegExp(`(${alternatives}),\\s*${escapePattern(pageWord)}\\s*(\\d+)`, "g")
}

function numberPattern(numbers: readonly string[]): RegExp | null {
  const values = [...new Set(numbers)].filter((value) => value.trim() !== "")
  if (values.length === 0) return null
  const alternatives = values
    .sort((left, right) => right.length - left.length)
    .map(escapePattern)
    .join("|")
  return new RegExp(`(?<![\\d.,])(${alternatives})(?![\\d]|[.,]\\d)`, "g")
}

function splitBy(
  text: string,
  pattern: RegExp | null,
  make: (match: RegExpExecArray) => AnswerSegment,
): AnswerSegment[] {
  if (pattern === null) return [{ kind: "text", text }]
  const segments: AnswerSegment[] = []
  let last = 0
  for (const match of text.matchAll(pattern)) {
    const start = match.index
    if (start > last) segments.push({ kind: "text", text: text.slice(last, start) })
    segments.push(make(match))
    last = start + match[0].length
  }
  if (last < text.length) segments.push({ kind: "text", text: text.slice(last) })
  return segments
}

export function answerSegments(
  text: string,
  manuals: readonly string[],
  pageWord: string,
  numbers: readonly string[],
): AnswerSegment[] {
  const pages = splitBy(text, pagePattern(manuals, pageWord), (match) => ({
    kind: "page",
    text: match[0],
    manual: match[1] ?? "",
    page: Number(match[2]),
  }))
  const marks = numberPattern(numbers)
  return pages
    .flatMap((segment) =>
      segment.kind === "text"
        ? splitBy(segment.text, marks, (match) => ({ kind: "number", text: match[0] }))
        : [segment],
    )
    .flatMap((segment) =>
      segment.kind === "text"
        ? splitBy(segment.text, VALUE_PATTERN, (match) => ({ kind: "value", text: match[0] }))
        : [segment],
    )
}
