import type { MessageKey } from "@/shared/i18n"
import type { IconName, StatusTone } from "@/shared/ui"
import type { UrgencyReason } from "./ticket-terms"
import type { Diagnosis } from "./vehicle.types"
import { RECHECK_CONFIDENCE } from "./verdict"

export interface VerdictAction {
  readonly label: MessageKey
  readonly tone: StatusTone
  readonly icon: IconName
}

export type ConfidenceLevel = "high" | "partial" | "low"

const SURE_CONFIDENCE = 0.7
export const CONFIDENCE_STEPS = 5

const RISK_ACTION: Readonly<Record<"high" | "medium" | "low", VerdictAction>> = {
  high: { label: "vehicle:verdict.action.stop", tone: "danger", icon: "alert" },
  medium: { label: "vehicle:verdict.action.service", tone: "warning", icon: "waiting" },
  low: { label: "vehicle:verdict.action.later", tone: "neutral", icon: "info" },
}

export const CONFIDENCE_LABEL: Readonly<Record<ConfidenceLevel, MessageKey>> = {
  high: "workspace:verdict.sure.high",
  partial: "workspace:verdict.sure.partial",
  low: "workspace:verdict.sure.low",
}

export const CONFIDENCE_TONE: Readonly<Record<ConfidenceLevel, StatusTone>> = {
  high: "success",
  partial: "warning",
  low: "danger",
}

const RAISING_REASONS: readonly UrgencyReason[] = ["failure_risk", "rising_score"]

export function verdictAction(diagnosis: Diagnosis): VerdictAction {
  const { outcome, warnings, risk } = diagnosis.verdict
  if (outcome === "check_failed")
    return { label: "vehicle:verdict.action.record", tone: "danger", icon: "failed" }
  if (outcome === "fault_mismatch")
    return { label: "vehicle:verdict.action.mismatch", tone: "danger", icon: "mismatch" }
  if (outcome === "normal")
    return { label: "vehicle:verdict.action.normal", tone: "success", icon: "success" }
  if (warnings.includes("recheck_required"))
    return { label: "vehicle:verdict.action.recheck", tone: "warning", icon: "retry" }
  if (risk === null || risk === undefined)
    return { label: "vehicle:verdict.action.inspect", tone: "warning", icon: "alert" }
  return RISK_ACTION[risk]
}

export function confidenceLevel(confidence: number | null): ConfidenceLevel | null {
  if (confidence === null) return null
  if (confidence < RECHECK_CONFIDENCE) return "low"
  return confidence < SURE_CONFIDENCE ? "partial" : "high"
}

export function confidenceSteps(confidence: number): number {
  return Math.min(CONFIDENCE_STEPS, Math.max(1, Math.ceil(confidence * CONFIDENCE_STEPS)))
}

export function verdictReasons(reasons: readonly string[]): readonly UrgencyReason[] {
  const raising = RAISING_REASONS.filter((reason) => reasons.includes(reason))
  if (raising.length > 0) return raising
  return reasons.includes("routine_fault") ? ["routine_fault"] : []
}
