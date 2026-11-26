const PAGE_NUMBER = /^\s*\d{1,4}\s*(?:\n|$)/u
const BROKEN_WORD = /(\p{Ll})-[ \t]*\n[ \t]*(\p{Ll})/gu
const SPLIT_WORD = /(\p{Ll})- (\p{Ll})/gu
const BLANK_LINES = /\n{3,}/g
const EXCERPT_LIMIT = 220
const LINE_START = /^(?:[-–—•*]\s|\d{1,2}[.)]\s|\d{1,2}\s[-–]\s|\p{Lu}\s[-–]\s)/u
const TABLE_ROW = / \| /

function joined(previous: string, line: string): string {
  if (previous === "") return line
  if (TABLE_ROW.test(previous) || TABLE_ROW.test(line) || LINE_START.test(line))
    return `${previous}\n${line}`
  return previous.endsWith("-") ? `${previous}${line}` : `${previous} ${line}`
}

function reflow(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((block) =>
      block
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line !== "")
        .reduce(joined, ""),
    )
    .filter((block) => block !== "")
    .join("\n\n")
}

export function pageText(text: string): string {
  return reflow(
    text
      .replace(PAGE_NUMBER, "")
      .replace(BROKEN_WORD, "$1$2")
      .replace(SPLIT_WORD, "$1$2")
      .replace(BLANK_LINES, "\n\n"),
  ).trim()
}

export function excerpt(text: string, limit = EXCERPT_LIMIT): string {
  const flat = pageText(text).replace(/\s+/g, " ").trim()
  if (flat.length <= limit) return flat
  const cut = flat.slice(0, limit)
  const end = cut.lastIndexOf(" ")
  return `${(end > limit / 2 ? cut.slice(0, end) : cut).replace(/[\s,;:–-]+$/u, "")}…`
}
