import type { CheckSummary } from "@/entities/vehicle"
import type { MessageKey } from "@/shared/i18n"
import type { IconName, StatusTone } from "@/shared/ui"

export type Trend = "rising" | "stable" | "falling" | "unknown"

const WINDOW = 3
const STEP = 0.1

export const TREND_LABEL: Readonly<Record<Trend, MessageKey>> = {
  rising: "history:trend.rising",
  stable: "history:trend.stable",
  falling: "history:trend.falling",
  unknown: "history:trend.unknown",
}

export const TREND_ICON: Readonly<Record<Trend, IconName>> = {
  rising: "trend-up",
  stable: "trend-flat",
  falling: "trend-down",
  unknown: "pending",
}

export const TREND_TONE: Readonly<Record<Trend, StatusTone>> = {
  rising: "warning",
  stable: "neutral",
  falling: "success",
  unknown: "neutral",
}

export function scoreTrend(checks: readonly CheckSummary[]): Trend {
  const scores = checks
    .filter((check) => check.status !== "check_failed")
    .flatMap((check) => (check.anomaly_score === null ? [] : [check.anomaly_score]))
    .slice(-WINDOW)
  const first = scores[0]
  const last = scores.at(-1)
  if (scores.length < 2 || first === undefined || last === undefined) return "unknown"
  if (last - first >= STEP) return "rising"
  if (first - last >= STEP) return "falling"
  return "stable"
}
