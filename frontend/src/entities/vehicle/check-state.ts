import type { MessageKey } from "@/shared/i18n"
import type { IconName, StatusTone } from "@/shared/ui"
import type { CheckSummary, SignalQuality } from "./vehicle.types"

export type CheckState = "normal" | "anomaly" | "check_failed" | "pending"

export const CHECK_STATE_LABEL: Readonly<Record<CheckState, MessageKey>> = {
  normal: "vehicle:check.state.normal",
  anomaly: "vehicle:check.state.anomaly",
  check_failed: "vehicle:check.state.check_failed",
  pending: "vehicle:check.state.pending",
}

export const CHECK_STATE_ICON: Readonly<Record<CheckState, IconName>> = {
  normal: "success",
  anomaly: "alert",
  check_failed: "failed",
  pending: "pending",
}

export const CHECK_STATE_TONE: Readonly<Record<CheckState, StatusTone>> = {
  normal: "success",
  anomaly: "warning",
  check_failed: "danger",
  pending: "neutral",
}

export const QUALITY_LABEL: Readonly<Record<SignalQuality, MessageKey>> = {
  good: "vehicle:check.quality.good",
  warning: "vehicle:check.quality.warning",
  bad: "vehicle:check.quality.bad",
}

export function checkState(check: CheckSummary | null | undefined): CheckState {
  return check?.status ?? "pending"
}
