import { describe, expect, it } from "vitest"
import { Resampler } from "@/shared/audio"

describe("Resampler", () => {
  it("keeps a third of the samples from 48 kHz across chunks", () => {
    const resampler = new Resampler(48_000, 16_000)
    const lengths = [1000, 1000, 1000].map(() => resampler.push(new Float32Array(1000)).length)

    expect(lengths.reduce((sum, length) => sum + length, 0)).toBe(1000)
  })

  it("keeps the level of a constant signal", () => {
    const output = new Resampler(44_100, 16_000).push(new Float32Array(4410).fill(0.25))

    expect(output.every((value) => Math.abs(value - 0.25) < 1e-6)).toBe(true)
  })

  it("passes audio through at the target rate", () => {
    const input = Float32Array.from([0.1, 0.2, 0.3])

    expect(Array.from(new Resampler(16_000, 16_000).push(input))).toEqual(Array.from(input))
  })
})
