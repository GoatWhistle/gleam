export type AnswerSegment =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "number"; readonly text: string }
  | { readonly kind: "value"; readonly text: string }
  | {
      readonly kind: "page"
      readonly text: string
      readonly manual: string
      readonly page: number
      readonly follows?: boolean
    }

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

const OPENING = /\(\s*$/
const JOINER = /^\s*[;,]\s*$/
const LIST_START = /(?:^|\s+)(?=\d{1,2}[.)]\s+\p{Lu})/u

function samePage(left: AnswerSegment | undefined, right: AnswerSegment): boolean {
  return (
    left?.kind === "page" &&
    right.kind === "page" &&
    left.manual === right.manual &&
    left.page === right.page
  )
}

function pushMark(result: AnswerSegment[], segment: AnswerSegment): void {
  const spaced = result.at(-1)?.text === " "
  if (!samePage(spaced ? result.at(-2) : result.at(-1), segment)) {
    result.push(segment)
    return
  }
  if (spaced) result.pop()
}

function cleanText(
  segments: readonly AnswerSegment[],
  index: number,
  text: string,
  open: boolean,
): { readonly text: string; readonly open: boolean } {
  const before = segments[index - 1]?.kind === "page"
  const after = segments[index + 1]?.kind === "page"
  let clean = before && after && JOINER.test(text) ? " " : text
  let inside = open
  if (inside && clean.includes(")")) {
    clean = clean.replace(")", "")
    inside = false
  }
  if (after && OPENING.test(clean)) {
    clean = clean.replace(OPENING, "")
    inside = true
  }
  return { text: clean, open: inside }
}

export function unwrapReferences(segments: readonly AnswerSegment[]): AnswerSegment[] {
  const result: AnswerSegment[] = []
  let open = false
  segments.forEach((segment, index) => {
    if (segment.kind !== "text") {
      pushMark(result, segment)
      return
    }
    const cleaned = cleanText(segments, index, segment.text, open)
    open = cleaned.open
    if (cleaned.text !== "") result.push({ kind: "text", text: cleaned.text })
  })
  return result
}

function joinText(left: string, right: string): string {
  return /^[\s.,;:!?)]/.test(right) ? left.trimEnd() + right : left + right
}

function lastPage(result: readonly AnswerSegment[]): AnswerSegment | undefined {
  const last = result.at(-1)
  return last?.kind === "text" && last.text.trim() === "" ? result.at(-2) : last
}

export function dropRepeatedPages(segments: readonly AnswerSegment[]): AnswerSegment[] {
  const seen = new Set<string>()
  const result: AnswerSegment[] = []
  for (const segment of segments) {
    const last = result.at(-1)
    if (segment.kind === "text" && last?.kind === "text") {
      result[result.length - 1] = { kind: "text", text: joinText(last.text, segment.text) }
      continue
    }
    if (segment.kind !== "page") {
      result.push(segment)
      continue
    }
    const key = `${segment.manual}:${segment.page.toString()}`
    if (seen.has(key)) continue
    seen.add(key)
    const before = lastPage(result)
    if (before?.kind !== "page" || before.manual !== segment.manual) {
      result.push(segment)
      continue
    }
    if (before !== last) result.pop()
    result.push({ ...segment, follows: true })
  }
  return result
}

export function listItems(text: string): string[] {
  const parts = text
    .split(LIST_START)
    .map((part) => part.trim())
    .filter((part) => part !== "")
  const numbered = parts.every((part, index) =>
    new RegExp(`^${(index + 1).toString()}[.)] `).test(part),
  )
  if (parts.length < 2 || !numbered) return [text]
  return parts.map((part) => part.replace(/^\d{1,2}[.)]\s+/, ""))
}
