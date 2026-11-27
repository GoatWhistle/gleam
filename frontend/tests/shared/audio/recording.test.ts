import { describe, expect, it, vi } from "vitest"
import { type Microphone, Recording, type RecordingEnd } from "@/shared/audio"
import { joined, quiet, tone } from "./signal"

const MIC_RATE = 48_000

function microphone(): Microphone {
  return { sampleRate: MIC_RATE, onSamples: null, onEnded: null, close: vi.fn(async () => {}) }
}

function feed(mic: Microphone, samples: Float32Array) {
  for (let offset = 0; offset < samples.length; offset += 4096) {
    mic.onSamples?.(samples.subarray(offset, offset + 4096))
  }
}

function record(limitSeconds = 60) {
  const mic = microphone()
  const ends: RecordingEnd[] = []
  const recording = new Recording(mic, {
    silenceSeconds: 5,
    limitSeconds,
    tailSeconds: 0.5,
    onAutoStop: (end) => ends.push(end),
  })
  return { mic, ends, recording }
}

describe("Recording", () => {
  it("stops after five quiet seconds following speech and trims the tail", async () => {
    const { mic, ends, recording } = record()
    feed(mic, joined(tone(1, 0.3, MIC_RATE), quiet(4.5, MIC_RATE)))
    expect(ends).toEqual([])

    feed(mic, quiet(0.7, MIC_RATE))
    expect(ends[0]).toBe("silence")

    const clip = recording.clip()
    expect(clip).not.toBeNull()
    const seconds = ((clip?.size ?? 0) - 44) / 2 / 16_000
    expect(seconds).toBeGreaterThan(1.4)
    expect(seconds).toBeLessThan(1.6)
  })

  it("stops on silence without a clip when nobody speaks", () => {
    const { mic, ends, recording } = record()
    feed(mic, quiet(5.1, MIC_RATE))

    expect(ends[0]).toBe("silence")
    expect(recording.heard).toBe(false)
    expect(recording.clip()).toBeNull()
  })

  it("stops at the length limit while speech goes on", () => {
    const { mic, ends } = record(2)
    feed(mic, tone(2.2, 0.3, MIC_RATE))

    expect(ends[0]).toBe("limit")
  })

  it("reports the loudness of the latest audio between zero and one", () => {
    const { mic, recording } = record()
    expect(recording.level).toBe(0)

    feed(mic, tone(0.2, 0.3, MIC_RATE))
    expect(recording.level).toBeGreaterThan(0.5)
    expect(recording.level).toBeLessThanOrEqual(1)

    feed(mic, quiet(0.2, MIC_RATE))
    expect(recording.level).toBe(0)
  })

  it("closes the microphone once and ignores later audio", async () => {
    const { mic, ends, recording } = record()
    await recording.close()
    await recording.close()
    feed(mic, quiet(6, MIC_RATE))

    expect(mic.close).toHaveBeenCalledTimes(1)
    expect(ends).toEqual([])
  })
})
