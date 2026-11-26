import { pageText } from "./manual-text"

export interface HighlightPart {
  readonly text: string
  readonly marked: boolean
}

interface Collapsed {
  readonly text: string
  readonly origin: readonly number[]
}

const PROBE_LENGTH = 60

function collapse(source: string): Collapsed {
  let text = ""
  const origin: number[] = []
  let space = false
  for (let index = 0; index < source.length; index += 1) {
    const char = source.charAt(index)
    if (/\s/.test(char)) {
      if (!space && text !== "" && !text.endsWith("-")) {
        text += " "
        origin.push(index)
      }
      space = true
      continue
    }
    space = false
    text += char.toLowerCase()
    origin.push(index)
  }
  return { text, origin }
}

function locate(page: Collapsed, quote: string): [number, number] | null {
  const wanted = collapse(quote).text.trim()
  if (wanted === "") return null
  for (const probe of [wanted, wanted.slice(0, PROBE_LENGTH)]) {
    const start = page.text.indexOf(probe)
    if (start >= 0) return [start, start + probe.length]
  }
  return null
}

export function highlightQuote(source: string, quote: string | undefined): HighlightPart[] {
  const page = pageText(source)
  if (quote === undefined) return [{ text: page, marked: false }]
  const collapsed = collapse(page)
  const range = locate(collapsed, pageText(quote))
  if (range === null) return [{ text: page, marked: false }]
  const start = collapsed.origin[range[0]] ?? 0
  const last = collapsed.origin[range[1] - 1] ?? page.length - 1
  return [
    { text: page.slice(0, start), marked: false },
    { text: page.slice(start, last + 1), marked: true },
    { text: page.slice(last + 1), marked: false },
  ].filter((part) => part.text !== "")
}
