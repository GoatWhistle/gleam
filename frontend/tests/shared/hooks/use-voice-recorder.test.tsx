import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { type Microphone, MicrophoneError, openMicrophone } from "@/shared/audio/microphone"
import { useVoiceRecorder, type VoiceClip } from "@/shared/hooks"
import { joined, quiet, RATE, tone } from "../audio/signal"

vi.mock(import("@/shared/audio/microphone"), async (original) => ({
  ...(await original()),
  microphoneSupported: () => true,
  openMicrophone: vi.fn(),
}))

const open = vi.mocked(openMicrophone)

function fakeMicrophone(): Microphone {
  return { sampleRate: RATE, onSamples: null, onEnded: null, close: vi.fn(async () => {}) }
}

function feed(mic: Microphone, samples: Float32Array) {
  act(() => {
    for (let offset = 0; offset < samples.length; offset += 2048) {
      mic.onSamples?.(samples.subarray(offset, offset + 2048))
    }
  })
}

async function started(onClip: (clip: VoiceClip) => void = () => {}) {
  const mic = fakeMicrophone()
  open.mockResolvedValueOnce(mic)
  const hook = renderHook(() => useVoiceRecorder({ silenceSeconds: 5, limitSeconds: 60, onClip }))
  await act(async () => hook.result.current.start())
  return { mic, hook }
}

describe("useVoiceRecorder", () => {
  beforeEach(() => open.mockReset())
  afterEach(() => vi.useRealTimers())

  it("hands over the clip after five quiet seconds", async () => {
    const clips: VoiceClip[] = []
    const { mic, hook } = await started((clip) => clips.push(clip))
    expect(hook.result.current.startedAt).not.toBeNull()

    feed(mic, joined(tone(1), quiet(5.2)))

    expect(clips.map((clip) => clip.end)).toEqual(["silence"])
    expect(clips[0]?.wav.type).toBe("audio/wav")
    expect(hook.result.current.startedAt).toBeNull()
    expect(mic.close).toHaveBeenCalled()
  })

  it("hands over the clip on a manual stop", async () => {
    const clips: VoiceClip[] = []
    const { mic, hook } = await started((clip) => clips.push(clip))
    feed(mic, tone(1))

    act(() => hook.result.current.stop())

    expect(clips.map((clip) => clip.end)).toEqual(["manual"])
  })

  it("reports silence when nothing was said", async () => {
    const onClip = vi.fn()
    const { mic, hook } = await started(onClip)

    feed(mic, quiet(5.2))

    expect(onClip).not.toHaveBeenCalled()
    expect(hook.result.current.error).toBe("silence")
  })

  it("drops the clip when cancelled", async () => {
    const onClip = vi.fn()
    const { mic, hook } = await started(onClip)
    feed(mic, tone(1))

    act(() => hook.result.current.cancel())

    expect(onClip).not.toHaveBeenCalled()
    expect(hook.result.current.error).toBeNull()
    expect(mic.close).toHaveBeenCalled()
  })

  it("maps a denied permission", async () => {
    open.mockRejectedValueOnce(new MicrophoneError("denied"))
    const hook = renderHook(() =>
      useVoiceRecorder({ silenceSeconds: 5, limitSeconds: 60, onClip: () => {} }),
    )

    await act(async () => hook.result.current.start())

    expect(hook.result.current.error).toBe("denied")
    expect(hook.result.current.startedAt).toBeNull()
  })

  it("reports a microphone that disappears mid-recording", async () => {
    const { mic, hook } = await started()

    act(() => mic.onEnded?.())

    expect(hook.result.current.error).toBe("microphone")
    expect(hook.result.current.startedAt).toBeNull()
  })

  it("closes a microphone that opens after cancel", async () => {
    const mic = fakeMicrophone()
    let resolve: (value: Microphone) => void = () => {}
    open.mockReturnValueOnce(new Promise((done) => (resolve = done)))
    const hook = renderHook(() =>
      useVoiceRecorder({ silenceSeconds: 5, limitSeconds: 60, onClip: () => {} }),
    )
    act(() => hook.result.current.start())
    act(() => hook.result.current.cancel())

    await act(async () => resolve(mic))

    expect(mic.close).toHaveBeenCalled()
    expect(hook.result.current.startedAt).toBeNull()
  })
})
