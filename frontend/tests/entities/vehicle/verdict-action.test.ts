import { describe, expect, it } from "vitest"
import {
  confidenceLevel,
  confidenceSteps,
  type Diagnosis,
  verdictAction,
  verdictReasons,
} from "@/entities/vehicle"

type Verdict = Diagnosis["verdict"]

function diagnosis(verdict: Partial<Verdict>): Diagnosis {
  return {
    verdict: { outcome: "anomaly", warnings: [], risk: null, risk_reasons: [], ...verdict },
  } as unknown as Diagnosis
}

describe("verdict action", () => {
  it("puts the action first for every outcome", () => {
    expect(verdictAction(diagnosis({ outcome: "normal" })).label).toBe(
      "vehicle:verdict.action.normal",
    )
    expect(verdictAction(diagnosis({ outcome: "check_failed" })).label).toBe(
      "vehicle:verdict.action.record",
    )
    expect(verdictAction(diagnosis({ outcome: "fault_mismatch" })).label).toBe(
      "vehicle:verdict.action.mismatch",
    )
  })

  it("follows the risk of an anomaly", () => {
    expect(verdictAction(diagnosis({ risk: "high" }))).toMatchObject({
      label: "vehicle:verdict.action.stop",
      tone: "danger",
    })
    expect(verdictAction(diagnosis({ risk: "medium" })).label).toBe(
      "vehicle:verdict.action.service",
    )
    expect(verdictAction(diagnosis({ risk: null })).label).toBe("vehicle:verdict.action.inspect")
  })

  it("asks for a new check below the confidence threshold", () => {
    const verdict = diagnosis({ risk: "high", warnings: ["recheck_required"] })
    expect(verdictAction(verdict).label).toBe("vehicle:verdict.action.recheck")
  })
})

describe("confidence in words", () => {
  it("maps the model confidence to three levels and five steps", () => {
    expect(confidenceLevel(null)).toBeNull()
    expect(confidenceLevel(0.48)).toBe("low")
    expect(confidenceLevel(0.6)).toBe("partial")
    expect(confidenceLevel(0.77)).toBe("high")
    expect(confidenceSteps(0.77)).toBe(4)
    expect(confidenceSteps(0.01)).toBe(1)
  })
})

describe("verdict reasons", () => {
  it("shows what raises the risk and hides the routine reason next to it", () => {
    expect(verdictReasons(["rising_score", "routine_fault"])).toEqual(["rising_score"])
    expect(verdictReasons(["routine_fault", "noisy_recording"])).toEqual(["routine_fault"])
    expect(verdictReasons(["low_confidence"])).toEqual([])
  })
})
