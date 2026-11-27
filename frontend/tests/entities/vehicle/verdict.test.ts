import { describe, expect, it } from "vitest"
import { needsAcknowledgement, refusalText } from "@/entities/vehicle/ticket-terms"
import type {
  Diagnosis,
  Message,
  Outcome,
  TicketDraft,
  VerdictWarning,
} from "@/entities/vehicle/vehicle.types"
import {
  allowsTicket,
  answersQuestion,
  explanationOf,
  isAnomaly,
  OUTCOME_KIND,
  verdictMessage,
} from "@/entities/vehicle/verdict"

function diagnosis(outcome: Outcome, warnings: VerdictWarning[] = []): Diagnosis {
  return {
    session_id: "S-0005",
    checked_at: "2026-10-29T12:20:00Z",
    status:
      outcome === "normal" ? "normal" : outcome === "check_failed" ? "check_failed" : "anomaly",
    anomaly_type: "F08",
    anomaly_title: null,
    anomaly_score: 0.76,
    confidence: 0.73,
    signal_quality: "good",
    fault_mismatch: false,
    instruction_in_data: false,
    description: "",
    heard: "",
    data_commands: [],
    model_version: "v1",
    verdict: { outcome, warnings, risk: null, risk_reasons: [] },
  }
}

function message(id: string, fields: Partial<Message>): Message {
  return {
    id,
    role: "gleam",
    text: "",
    created_at: "2026-11-26T13:00:00Z",
    session_id: "S-0005",
    diagnosis: null,
    answer: null,
    citations: [],
    tools: [],
    mode: null,
    ticket: null,
    ...fields,
  }
}

const answer = {
  insufficient: false,
  no_instruction: false,
  observations: "o",
  hypotheses: "",
  checks: "",
  repair: "",
  limitations: "",
  unsupported_numbers: [],
  unsupported_ban: false,
  verified_numbers: 0,
  conflicts: "",
}

describe("verdict rules", () => {
  it("treats both anomaly outcomes as anomalies", () => {
    expect(isAnomaly(diagnosis("anomaly"))).toBe(true)
    expect(isAnomaly(diagnosis("anomaly_low_confidence"))).toBe(true)
    expect(isAnomaly(diagnosis("normal"))).toBe(false)
    expect(isAnomaly(diagnosis("check_failed"))).toBe(false)
    expect(isAnomaly(diagnosis("fault_mismatch"))).toBe(false)
  })

  it("treats a fault the engine cannot have as a model error, not a finding", () => {
    expect(OUTCOME_KIND.fault_mismatch).toBe("model_error")
    expect(OUTCOME_KIND.anomaly).toBe("finding")
    expect(OUTCOME_KIND.check_failed).toBe("no_data")
    expect(allowsTicket(diagnosis("fault_mismatch"))).toBe(false)
    expect(refusalText("fault_mismatch")).toBe("vehicle:refusal.fault_mismatch")
  })

  it("blocks a ticket when the check must be repeated", () => {
    expect(allowsTicket(diagnosis("anomaly"))).toBe(true)
    expect(allowsTicket(diagnosis("anomaly_low_confidence", ["noisy_recording"]))).toBe(true)
    expect(allowsTicket(diagnosis("anomaly_low_confidence", ["recheck_required"]))).toBe(false)
    expect(allowsTicket(diagnosis("check_failed"))).toBe(false)
  })

  it("finds the latest verdict of a check and the explanation after it", () => {
    const first = message("1", { diagnosis: diagnosis("anomaly") })
    const second = message("2", { diagnosis: diagnosis("anomaly") })
    const explained = message("3", { answer })
    const messages = [first, second, explained]
    expect(verdictMessage(messages, "S-0005")).toBe(second)
    expect(explanationOf(messages, second)).toBe(explained)
    expect(verdictMessage(messages, "S-0001")).toBeUndefined()
  })

  it("tells a reply to the mechanic from an explanation of the verdict", () => {
    const verdict = message("1", { diagnosis: diagnosis("anomaly") })
    const explanation = message("2", { answer })
    const question = message("3", { role: "technician", text: "Q" })
    const reply = message("4", { answer })
    const messages = [verdict, explanation, question, reply]
    expect(answersQuestion(messages, explanation)).toBe(false)
    expect(answersQuestion(messages, reply)).toBe(true)
    expect(answersQuestion(messages, verdict)).toBe(false)
  })

  it("treats a verdict that carries its own answer as explained", () => {
    const combined = message("4", { diagnosis: diagnosis("anomaly"), answer })
    expect(explanationOf([combined], combined)).toBe(combined)
  })

  it("asks for acknowledgement only for warning reasons", () => {
    const draft = { urgency_reasons: ["failure_risk"] } as unknown as TicketDraft
    expect(needsAcknowledgement(draft)).toBe(false)
    expect(needsAcknowledgement({ ...draft, urgency_reasons: ["noisy_recording"] })).toBe(true)
    expect(needsAcknowledgement({ ...draft, urgency_reasons: ["low_confidence"] })).toBe(true)
  })

  it("falls back to a generic refusal text for unknown reasons", () => {
    expect(refusalText("no_instruction")).toBe("vehicle:refusal.no_instruction")
    expect(refusalText("something_new")).toBe("vehicle:refusal.unknown")
    expect(refusalText(null)).toBe("vehicle:refusal.unknown")
  })
})
