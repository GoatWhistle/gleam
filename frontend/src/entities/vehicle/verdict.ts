import type { MessageKey } from "@/shared/i18n"
import type { IconName, StatusTone } from "@/shared/ui"
import type { Diagnosis, Message, Outcome, VerdictWarning } from "./vehicle.types"

export const RECHECK_CONFIDENCE = 0.5

export const ANOMALY_SCORE_LINE = 0.5

export const OUTCOME_LABEL: Readonly<Record<Outcome, MessageKey>> = {
  normal: "vehicle:verdict.outcome.normal",
  anomaly: "vehicle:verdict.outcome.anomaly",
  anomaly_low_confidence: "vehicle:verdict.outcome.anomaly_low_confidence",
  check_failed: "vehicle:verdict.outcome.check_failed",
  fault_mismatch: "vehicle:verdict.outcome.fault_mismatch",
}

export const OUTCOME_ADVICE: Readonly<Record<Outcome, MessageKey>> = {
  normal: "vehicle:verdict.advice.normal",
  anomaly: "vehicle:verdict.advice.anomaly",
  anomaly_low_confidence: "vehicle:verdict.advice.anomaly_low_confidence",
  check_failed: "vehicle:verdict.advice.check_failed",
  fault_mismatch: "vehicle:verdict.advice.fault_mismatch",
}

export const OUTCOME_ICON: Readonly<Record<Outcome, IconName>> = {
  normal: "success",
  anomaly: "alert",
  anomaly_low_confidence: "uncertain",
  check_failed: "failed",
  fault_mismatch: "mismatch",
}

export const OUTCOME_TONE: Readonly<Record<Outcome, StatusTone>> = {
  normal: "success",
  anomaly: "warning",
  anomaly_low_confidence: "warning",
  check_failed: "danger",
  fault_mismatch: "danger",
}

export type OutcomeKind = "finding" | "model_error" | "no_data"

export const OUTCOME_KIND: Readonly<Record<Outcome, OutcomeKind>> = {
  normal: "finding",
  anomaly: "finding",
  anomaly_low_confidence: "finding",
  check_failed: "no_data",
  fault_mismatch: "model_error",
}

export const WARNING_TEXT: Readonly<Record<VerdictWarning, MessageKey>> = {
  noisy_recording: "vehicle:verdict.warning.noisy_recording",
  low_confidence: "vehicle:verdict.warning.low_confidence",
  recheck_required: "vehicle:verdict.warning.recheck_required",
}

export const WARNING_ICON: Readonly<Record<VerdictWarning, IconName>> = {
  noisy_recording: "noise",
  low_confidence: "uncertain",
  recheck_required: "retry",
}

export function isAnomaly(diagnosis: Diagnosis): boolean {
  const { outcome } = diagnosis.verdict
  return outcome === "anomaly" || outcome === "anomaly_low_confidence"
}

export function allowsTicket(diagnosis: Diagnosis): boolean {
  return isAnomaly(diagnosis) && !diagnosis.verdict.warnings.includes("recheck_required")
}

export function verdictMessage(
  messages: readonly Message[],
  sessionId: string | null | undefined,
): Message | undefined {
  return messages.findLast(
    (message) => message.diagnosis !== null && message.diagnosis.session_id === sessionId,
  )
}

export function answersQuestion(messages: readonly Message[], message: Message): boolean {
  const index = messages.findIndex((item) => item.id === message.id)
  return index > 0 && messages[index - 1]?.role === "technician"
}

export function explanationOf(messages: readonly Message[], verdict: Message): Message | undefined {
  if (verdict.answer !== null) return verdict
  const start = messages.indexOf(verdict)
  return messages
    .slice(start + 1)
    .find((message) => message.answer !== null && message.session_id === verdict.session_id)
}
