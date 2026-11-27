import { describe, expect, it } from "vitest"
import { encodeWav, WAV_SAMPLE_RATE } from "@/shared/audio"

async function bytesOf(blob: Blob): Promise<DataView> {
  return new DataView(await blob.arrayBuffer())
}

function ascii(view: DataView, offset: number, length: number): string {
  return String.fromCharCode(...Array.from({ length }, (_, index) => view.getUint8(offset + index)))
}

describe("encodeWav", () => {
  it("writes a 16 kHz mono 16-bit PCM header", async () => {
    const wav = encodeWav(new Float32Array(WAV_SAMPLE_RATE))
    const view = await bytesOf(wav)

    expect(wav.type).toBe("audio/wav")
    expect(view.byteLength).toBe(44 + WAV_SAMPLE_RATE * 2)
    expect([ascii(view, 0, 4), ascii(view, 8, 4), ascii(view, 36, 4)]).toEqual([
      "RIFF",
      "WAVE",
      "data",
    ])
    expect(view.getUint16(20, true)).toBe(1)
    expect(view.getUint16(22, true)).toBe(1)
    expect(view.getUint32(24, true)).toBe(WAV_SAMPLE_RATE)
    expect(view.getUint16(34, true)).toBe(16)
    expect(view.getUint32(40, true)).toBe(WAV_SAMPLE_RATE * 2)
  })

  it("clips samples to the 16-bit range", async () => {
    const view = await bytesOf(encodeWav(Float32Array.from([2, -2, 0, 0.5])))

    expect([0, 1, 2, 3].map((index) => view.getInt16(44 + index * 2, true))).toEqual([
      32_767, -32_768, 0, 16_383,
    ])
  })
})
