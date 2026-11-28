import { describe, expect, it } from "vitest"
import { frameLevelDb, VoiceActivity } from "@/shared/audio"
import { joined, noise, quiet, RATE, tone } from "./signal"

function heard(samples: Float32Array): VoiceActivity {
  const activity = new VoiceActivity(RATE)
  for (let offset = 0; offset < samples.length; offset += 2048) {
    activity.push(samples.subarray(offset, offset + 2048))
  }
  return activity
}

describe("VoiceActivity", () => {
  it("measures frame level in dBFS", () => {
    expect(frameLevelDb(new Float32Array(480))).toBe(-100)
    expect(frameLevelDb(new Float32Array(480).fill(1))).toBeCloseTo(0)
  })

  it("counts quiet time from the end of speech", () => {
    const activity = heard(joined(quiet(1), tone(1), quiet(2)))

    expect(activity.heard).toBe(true)
    expect(activity.quietSeconds).toBeGreaterThan(1.9)
    expect(activity.quietSeconds).toBeLessThan(2.1)
    expect(activity.voicedUntil / RATE).toBeCloseTo(2, 1)
  })

  it("counts quiet time from the start while nobody speaks", () => {
    const activity = heard(quiet(3))

    expect(activity.heard).toBe(false)
    expect(activity.quietSeconds).toBeCloseTo(3, 1)
  })

  it("ignores steady background noise and short clicks", () => {
    const activity = heard(joined(noise(4, 0.03), tone(0.06, 0.5), noise(2, 0.03)))

    expect(activity.heard).toBe(false)
  })

  it("hears speech that starts with the recording", () => {
    const activity = heard(joined(tone(1), quiet(1)))

    expect(activity.heard).toBe(true)
    expect(activity.quietSeconds).toBeCloseTo(1, 1)
  })

  it("hears speech over steady background noise", () => {
    const activity = heard(joined(noise(2, 0.02), tone(1, 0.4), noise(1, 0.02)))

    expect(activity.heard).toBe(true)
  })

  it("counts loud room noise after speech as quiet", () => {
    const activity = heard(joined(tone(1, 0.4), noise(6, 0.06)))

    expect(activity.heard).toBe(true)
    expect(activity.quietSeconds).toBeGreaterThan(5.5)
  })
})
