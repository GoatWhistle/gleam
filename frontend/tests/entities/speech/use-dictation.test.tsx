import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  type SpeechTranscript,
  useSpeechStatus,
  useTranscription,
} from "@/entities/speech/speech.queries"
import { useDictation } from "@/entities/speech/use-dictation"
import { ApiError } from "@/shared/api"
import { type Microphone, openMicrophone } from "@/shared/audio/microphone"
import { joined, quiet, RATE, tone } from "../../shared/audio/signal"

vi.mock(import("@/shared/audio/microphone"), async (original) => ({
  ...(await original()),
  microphoneSupported: () => true,
  openMicrophone: vi.fn(),
}))

vi.mock(import("@/entities/speech/speech.queries"), async (original) => ({
  ...(await original()),
  useSpeechStatus: vi.fn(),
  useTranscription: vi.fn(),
}))

interface Callbacks {
  readonly onSuccess: (result: SpeechTranscript) => void
  readonly onError: (error: unknown) => void
  readonly onSettled: () => void
}

const calls: { language: string; callbacks: Callbacks }[] = []
const mutate = vi.fn((input: { language: string }, callbacks: Callbacks) => {
  calls.push({ language: input.language, callbacks })
})

function settle(outcome: { text: string } | { error: unknown }) {
  const call = calls.at(-1)
  if (call === undefined) throw new Error("no transcription request")
  act(() => {
    if ("text" in outcome) call.callbacks.onSuccess({ text: outcome.text, duration_ms: 1000 })
    else call.callbacks.onError(outcome.error)
    call.callbacks.onSettled()
  })
}

function available(value: boolean) {
  vi.mocked(useSpeechStatus).mockReturnValue({
    data: { available: value, languages: [] },
  } as unknown as ReturnType<typeof useSpeechStatus>)
}

async function dictate(onText = vi.fn()) {
  const mic: Microphone = {
    sampleRate: RATE,
    onSamples: null,
    onEnded: null,
    close: vi.fn(async () => {}),
  }
  vi.mocked(openMicrophone).mockResolvedValueOnce(mic)
  const hook = renderHook(() => useDictation({ language: "kk", onText }))
  await act(async () => hook.result.current.start())
  act(() => mic.onSamples?.(joined(tone(1), quiet(5.2))))
  return { hook, onText }
}

describe("useDictation", () => {
  beforeEach(() => {
    calls.length = 0
    mutate.mockClear()
    available(true)
    vi.mocked(useTranscription).mockReturnValue({ mutate } as unknown as ReturnType<
      typeof useTranscription
    >)
  })

  it("is offered only when the server can transcribe", () => {
    available(false)
    const { result } = renderHook(() => useDictation({ language: "ru", onText: () => {} }))

    expect(result.current.supported).toBe(false)
  })

  it("sends the clip in the chosen language and passes the text on", async () => {
    const { hook, onText } = await dictate()
    expect(calls.map((call) => call.language)).toEqual(["kk"])
    expect(hook.result.current.transcribing).toBe(true)

    settle({ text: "Tightening torque" })

    expect(onText).toHaveBeenCalledWith("Tightening torque", "silence")
    expect(hook.result.current.transcribing).toBe(false)
  })

  it("treats an empty transcript as silence", async () => {
    const { hook, onText } = await dictate()

    settle({ text: "" })

    expect(onText).not.toHaveBeenCalled()
    expect(hook.result.current.error).toBe("silence")
  })

  it.each([
    [new ApiError(503, "speech_unavailable"), "unavailable"],
    [new ApiError(0, "network_unavailable"), "network"],
    [new ApiError(422, "invalid_audio"), "failed"],
  ])("maps %s to %s", async (error, expected) => {
    const { hook } = await dictate()

    settle({ error })

    expect(hook.result.current.error).toBe(expected)
  })

  it("drops a late transcript after cancel", async () => {
    const { hook, onText } = await dictate()

    act(() => hook.result.current.cancel())
    settle({ text: "Late answer" })

    expect(onText).not.toHaveBeenCalled()
    expect(hook.result.current.transcribing).toBe(false)
  })
})
