import type { MessageKey } from "@/shared/i18n"

export interface SummaryText {
  readonly key: MessageKey
  readonly values: Readonly<Record<string, string | number>>
}

const STATUS_KEY: Readonly<Record<string, MessageKey>> = {
  normal: "vehicle:check.state.normal",
  anomaly: "vehicle:check.state.anomaly",
  check_failed: "vehicle:check.state.check_failed",
}

const DIAGNOSIS = /^(S-\d+): (normal|anomaly|check_failed)(?: (F\d+))?$/
const MISSING = /^(S-\d+|.*): (not found|unavailable)$/
const SEARCH = /^(.*): (\d+)$/s
const PASSAGES = /^(\d+) instruction passages$/
const REFUSED = /^refused: (.+)$/

function diagnosisSummary(summary: string): SummaryText | null {
  const found = DIAGNOSIS.exec(summary)
  if (found !== null) {
    const [, session = "", status = "", code] = found
    return code === undefined
      ? { key: "workspace:toolSummary.diagnosis", values: { session, status } }
      : { key: "workspace:toolSummary.diagnosisCode", values: { session, status, code } }
  }
  const missing = MISSING.exec(summary)
  if (missing === null) return null
  return { key: "workspace:toolSummary.diagnosisMissing", values: { session: missing[1] ?? "" } }
}

function searchSummary(summary: string): SummaryText | null {
  const passages = PASSAGES.exec(summary)
  if (passages !== null)
    return { key: "workspace:toolSummary.instructions", values: { count: Number(passages[1]) } }
  const search = SEARCH.exec(summary)
  if (search === null) return null
  return {
    key: "workspace:toolSummary.search",
    values: { query: search[1] ?? "", count: Number(search[2]) },
  }
}

function ticketSummary(summary: string): SummaryText | null {
  if (summary === "draft") return { key: "workspace:toolSummary.draft", values: {} }
  if (summary.startsWith("rejected:")) return { key: "workspace:toolSummary.notAsked", values: {} }
  const refused = REFUSED.exec(summary)
  if (refused !== null) return { key: "workspace:toolSummary.refused", values: {} }
  return { key: "workspace:toolSummary.draftId", values: { id: summary } }
}

export function toolSummary(tool: string, summary: string): SummaryText | null {
  if (tool === "get_diagnosis") return diagnosisSummary(summary)
  if (tool === "search_manual") return searchSummary(summary)
  if (tool === "create_ticket_draft") return ticketSummary(summary)
  return null
}

export function statusKey(status: string): MessageKey | null {
  return STATUS_KEY[status] ?? null
}
