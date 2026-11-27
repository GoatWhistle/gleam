import type { MessageKey } from "@/shared/i18n"
import type { IconName, StatusTone } from "@/shared/ui"
import type { CheckSummary } from "./vehicle.types"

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

export function trendChecks(checks: readonly CheckSummary[]): readonly CheckSummary[] {
  return checks
    .filter((check) => check.status !== "check_failed" && check.anomaly_score !== null)
    .slice(-WINDOW)
}

export function scoreTrend(checks: readonly CheckSummary[]): Trend {
  return scoresTrend(trendChecks(checks).map((check) => check.anomaly_score ?? 0))
}

export function scoresTrend(scores: readonly number[]): Trend {
  const window = scores.slice(-WINDOW)
  const first = window[0]
  const last = window.at(-1)
  if (window.length < 2 || first === undefined || last === undefined) return "unknown"
  if (last - first >= STEP) return "rising"
  if (first - last >= STEP) return "falling"
  return "stable"
}
