import type { MessageKey } from "@/shared/i18n"
import type { IconName, StatusTone } from "@/shared/ui"
import type { TicketDraft } from "./vehicle.types"

export type Urgency = TicketDraft["urgency"]

export const URGENCY_LEVELS: readonly Urgency[] = ["low", "medium", "high"]

export type RefusalReason =
  | "no_diagnosis"
  | "check_failed"
  | "not_anomaly"
  | "low_confidence"
  | "no_instruction"
  | "no_references"
  | "fault_mismatch"

export type UrgencyReason =
  | "failure_risk"
  | "routine_fault"
  | "rising_score"
  | "noisy_recording"
  | "low_confidence"

const REFUSAL_TEXT: Readonly<Record<RefusalReason, MessageKey>> = {
  no_diagnosis: "vehicle:refusal.no_diagnosis",
  check_failed: "vehicle:refusal.check_failed",
  not_anomaly: "vehicle:refusal.not_anomaly",
  low_confidence: "vehicle:refusal.low_confidence",
  no_instruction: "vehicle:refusal.no_instruction",
  no_references: "vehicle:refusal.no_references",
  fault_mismatch: "vehicle:refusal.fault_mismatch",
}

const URGENCY_REASON_TEXT: Readonly<Record<UrgencyReason, MessageKey>> = {
  failure_risk: "vehicle:urgencyReason.failure_risk",
  routine_fault: "vehicle:urgencyReason.routine_fault",
  rising_score: "vehicle:urgencyReason.rising_score",
  noisy_recording: "vehicle:urgencyReason.noisy_recording",
  low_confidence: "vehicle:urgencyReason.low_confidence",
}

export const URGENCY_LABEL: Readonly<Record<Urgency, MessageKey>> = {
  high: "vehicle:urgency.high",
  medium: "vehicle:urgency.medium",
  low: "vehicle:urgency.low",
}

export const URGENCY_MEANING: Readonly<Record<Urgency, MessageKey>> = {
  high: "vehicle:urgencyMeaning.high",
  medium: "vehicle:urgencyMeaning.medium",
  low: "vehicle:urgencyMeaning.low",
}

export const URGENCY_TONE: Readonly<Record<Urgency, StatusTone>> = {
  high: "danger",
  medium: "warning",
  low: "neutral",
}

export const URGENCY_ICON: Readonly<Record<Urgency, IconName>> = {
  high: "alert",
  medium: "waiting",
  low: "info",
}

const WARNING_REASONS: readonly string[] = ["noisy_recording", "low_confidence"]

export function refusalText(reason: string | null | undefined): MessageKey {
  return reason !== null && reason !== undefined && reason in REFUSAL_TEXT
    ? REFUSAL_TEXT[reason as RefusalReason]
    : "vehicle:refusal.unknown"
}

const REASON_ORDER: readonly string[] = [
  "failure_risk",
  "rising_score",
  "noisy_recording",
  "low_confidence",
  "routine_fault",
]

function reasonRank(reason: string): number {
  const rank = REASON_ORDER.indexOf(reason)
  return rank === -1 ? REASON_ORDER.length : rank
}

export function orderedReasons(reasons: readonly string[]): string[] {
  return reasons.toSorted((left, right) => reasonRank(left) - reasonRank(right))
}

export function urgencyReasonText(reason: string): MessageKey | null {
  return reason in URGENCY_REASON_TEXT ? URGENCY_REASON_TEXT[reason as UrgencyReason] : null
}

export function needsAcknowledgement(draft: TicketDraft): boolean {
  return draft.urgency_reasons.some((reason) => WARNING_REASONS.includes(reason))
}
