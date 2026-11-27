import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useSpeechInput } from "@/shared/hooks"

class FakeRecognition {
  static last: FakeRecognition | null = null
  lang = ""
  interimResults = false
  continuous = true
  maxAlternatives = 0
  onresult: ((event: { results: unknown }) => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  started = false
  constructor() {
    FakeRecognition.last = this
  }
  start() {
    this.started = true
  }
  stop() {
    this.onend?.()
  }
  abort() {
    this.onerror?.({ error: "aborted" })
    this.onend?.()
  }
  hear(...phrases: string[]) {
    const results = Object.assign(
      phrases.map((transcript) => ({ 0: { transcript }, length: 1 })),
      { length: phrases.length },
    )
    this.onresult?.({ results })
  }
}

function current(): FakeRecognition {
  if (FakeRecognition.last === null) throw new Error("recognition was not created")
  return FakeRecognition.last
}

describe("useSpeechInput", () => {
  beforeEach(() => {
    FakeRecognition.last = null
    vi.stubGlobal("webkitSpeechRecognition", FakeRecognition)
  })
  afterEach(() => vi.unstubAllGlobals())

  it("reports no support without the recognition API", () => {
    vi.unstubAllGlobals()
    const { result } = renderHook(() => useSpeechInput({ lang: "ru-RU", onText: () => {} }))
    expect(result.current.supported).toBe(false)
  })

  it("streams interim text in the chosen language and stops on end", () => {
    const heard: string[] = []
    const { result } = renderHook(() =>
      useSpeechInput({ lang: "ru-RU", onText: (text) => heard.push(text) }),
    )
    act(() => result.current.start())
    expect(current()).toMatchObject({ lang: "ru-RU", interimResults: true, started: true })
    expect(result.current.startedAt).not.toBeNull()
    act(() => current().hear("check the", " injector "))
    expect(heard.at(-1)).toBe("check the injector")
    act(() => result.current.stop())
    expect(result.current.startedAt).toBeNull()
  })

  it("maps a denied microphone to a readable error and clears it", () => {
    const { result } = renderHook(() => useSpeechInput({ lang: "ru-RU", onText: () => {} }))
    act(() => result.current.start())
    act(() => {
      current().onerror?.({ error: "not-allowed" })
      current().onend?.()
    })
    expect(result.current.error).toBe("denied")
    expect(result.current.startedAt).toBeNull()
    act(() => result.current.dismiss())
    expect(result.current.error).toBeNull()
  })

  it("ignores an aborted session and maps unknown errors to failed", () => {
    const { result } = renderHook(() => useSpeechInput({ lang: "ru-RU", onText: () => {} }))
    act(() => result.current.start())
    act(() => result.current.cancel())
    expect(result.current.error).toBeNull()
    act(() => result.current.start())
    act(() => current().onerror?.({ error: "language-not-supported" }))
    expect(result.current.error).toBe("failed")
  })
})
