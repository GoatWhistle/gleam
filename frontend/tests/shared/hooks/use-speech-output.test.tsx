import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { pickVoice, speechChunks, useSpeechOutput } from "@/shared/hooks"

class FakeUtterance {
  voice: unknown = null
  lang = ""
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  readonly text: string
  constructor(text: string) {
    this.text = text
  }
}

function voice(lang: string, localService = true): SpeechSynthesisVoice {
  return { lang, localService, name: lang, voiceURI: lang, default: false } as SpeechSynthesisVoice
}

function installSynthesis(voices: SpeechSynthesisVoice[]) {
  const spoken: FakeUtterance[] = []
  const engine = {
    getVoices: () => voices,
    speak: vi.fn((utterance: FakeUtterance) => spoken.push(utterance)),
    cancel: vi.fn(() => {
      for (const utterance of spoken.splice(0)) utterance.onerror?.()
    }),
    resume: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }
  vi.stubGlobal("speechSynthesis", engine)
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance)
  return { engine, spoken }
}

describe("pickVoice", () => {
  it("prefers a local voice of the same primary language", () => {
    const voices = [voice("en-US"), voice("ru-RU", false), voice("ru_RU")]
    expect(pickVoice(voices, "ru")?.lang).toBe("ru_RU")
    expect(pickVoice(voices, "kk")).toBeUndefined()
  })
})

describe("useSpeechOutput", () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("reports a missing voice and stays silent", () => {
    const { engine } = installSynthesis([voice("en-US")])
    const { result } = renderHook(() => useSpeechOutput("text", "ru"))
    expect(result.current).toMatchObject({ available: true, missing: true })
    act(() => result.current.toggle())
    expect(engine.speak).not.toHaveBeenCalled()
  })

  it("speaks with the matching voice and stops on the second press", () => {
    const { engine, spoken } = installSynthesis([voice("ru-RU")])
    const { result } = renderHook(() => useSpeechOutput("Torque 50", "ru"))
    expect(result.current.available).toBe(true)
    act(() => result.current.toggle())
    expect(result.current.speaking).toBe(true)
    expect(spoken[0]).toMatchObject({ text: "Torque 50", lang: "ru-RU" })
    act(() => result.current.toggle())
    expect(engine.cancel).toHaveBeenCalled()
    expect(result.current.speaking).toBe(false)
  })

  it("returns to idle when speech ends", () => {
    const { spoken } = installSynthesis([voice("ru-RU")])
    const { result } = renderHook(() => useSpeechOutput("Done", "ru"))
    act(() => result.current.toggle())
    act(() => spoken[0]?.onend?.())
    expect(result.current.speaking).toBe(false)
  })

  it("falls back to the voice of the text language", () => {
    const { spoken } = installSynthesis([voice("ru-RU")])
    const { result } = renderHook(() => useSpeechOutput("Text", "uz", "ru"))
    expect(result.current.available).toBe(true)
    act(() => result.current.toggle())
    expect(spoken[0]).toMatchObject({ lang: "ru-RU" })
  })

  it("lets the browser pick a voice when it lists none", () => {
    const { spoken } = installSynthesis([])
    const { result } = renderHook(() => useSpeechOutput("Text", "ru"))
    expect(result.current.available).toBe(true)
    act(() => result.current.toggle())
    expect(spoken[0]).toMatchObject({ voice: null, lang: "ru" })
  })

  it("speaks a long text in parts and ends after the last one", () => {
    const sentence = "A sentence of about sixty characters for the speech test."
    const { spoken } = installSynthesis([voice("ru-RU")])
    const { result } = renderHook(() => useSpeechOutput(Array(8).fill(sentence).join(" "), "ru"))
    act(() => result.current.toggle())
    expect(spoken.length).toBeGreaterThan(1)
    act(() => spoken[0]?.onend?.())
    expect(result.current.speaking).toBe(true)
    act(() => spoken.at(-1)?.onend?.())
    expect(result.current.speaking).toBe(false)
  })
})

describe("speechChunks", () => {
  it("keeps sentences whole and joins short ones", () => {
    expect(speechChunks("One. Two!  Three?")).toEqual(["One. Two! Three?"])
    expect(speechChunks("")).toEqual([])
  })
})
