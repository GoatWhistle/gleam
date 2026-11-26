import type { MessageKey } from "@/shared/i18n"
import type { IconName, StatusTone } from "@/shared/ui"
import type { CheckSummary, SignalQuality } from "./vehicle.types"

export type CheckState = "normal" | "anomaly" | "fault_mismatch" | "check_failed" | "pending"

export const CHECK_STATE_LABEL: Readonly<Record<CheckState, MessageKey>> = {
  normal: "vehicle:check.state.normal",
  anomaly: "vehicle:check.state.anomaly",
  fault_mismatch: "vehicle:check.state.fault_mismatch",
  check_failed: "vehicle:check.state.check_failed",
  pending: "vehicle:check.state.pending",
}

export const CHECK_STATE_ICON: Readonly<Record<CheckState, IconName>> = {
  normal: "success",
  anomaly: "alert",
  fault_mismatch: "mismatch",
  check_failed: "failed",
  pending: "pending",
}

export const CHECK_STATE_TONE: Readonly<Record<CheckState, StatusTone>> = {
  normal: "success",
  anomaly: "warning",
  fault_mismatch: "danger",
  check_failed: "danger",
  pending: "neutral",
}

export const QUALITY_LABEL: Readonly<Record<SignalQuality, MessageKey>> = {
  good: "vehicle:check.quality.good",
  warning: "vehicle:check.quality.warning",
  bad: "vehicle:check.quality.bad",
}

export function checkState(check: CheckSummary | null | undefined): CheckState {
  if (check?.fault_mismatch === true) return "fault_mismatch"
  return check?.status ?? "pending"
}
