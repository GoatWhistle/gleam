import { act, renderHook } from "@testing-library/react"
import type { ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { type ServerVoice, ServerVoiceContext, useSpeechOutput } from "@/shared/hooks"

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

function installBrowser(lang: string) {
  const voice = { lang, localService: true, name: lang, voiceURI: lang, default: false }
  const engine = {
    getVoices: () => [voice],
    speak: vi.fn(),
    cancel: vi.fn(),
    resume: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }
  vi.stubGlobal("speechSynthesis", engine)
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance)
  return engine
}

function serverWith(load: ServerVoice["load"]): (props: { children: ReactNode }) => ReactNode {
  const voice: ServerVoice = { languages: ["ru", "kk"], load }
  return ({ children }) => <ServerVoiceContext value={voice}>{children}</ServerVoiceContext>
}

const players: HTMLMediaElement[] = []

async function settle() {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

describe("useSpeechOutput with a server voice", () => {
  beforeEach(() => {
    players.length = 0
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
      this: HTMLMediaElement,
    ) {
      players.push(this)
      return Promise.resolve()
    })
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined)
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: vi.fn(() => "blob:voice"),
      revokeObjectURL: vi.fn(),
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("speaks through the server when it has the language, then returns to idle", async () => {
    const engine = installBrowser("ru-RU")
    const load = vi.fn(() => Promise.resolve(new Blob(["RIFF"])))
    const { result } = renderHook(() => useSpeechOutput("Tighten the nuts.", "ru"), {
      wrapper: serverWith(load),
    })
    act(() => result.current.toggle())
    await settle()
    expect(load).toHaveBeenCalledWith("Tighten the nuts.", "ru")
    expect(engine.speak).not.toHaveBeenCalled()
    expect(result.current.speaking).toBe(true)
    act(() => {
      players[0]?.dispatchEvent(new Event("ended"))
    })
    await settle()
    expect(result.current).toMatchObject({ speaking: false, failed: false })
  })

  it("leaves a language without a server voice to the browser", () => {
    const engine = installBrowser("uz-UZ")
    const load = vi.fn(() => Promise.resolve(new Blob(["RIFF"])))
    const { result } = renderHook(() => useSpeechOutput("Salom", "uz"), {
      wrapper: serverWith(load),
    })
    act(() => result.current.toggle())
    expect(engine.speak).toHaveBeenCalled()
    expect(load).not.toHaveBeenCalled()
  })

  it("is available without browser speech when the server has the language", () => {
    const { result } = renderHook(() => useSpeechOutput("Qozgaltqysh", null, "kk"), {
      wrapper: serverWith(() => Promise.resolve(new Blob(["RIFF"]))),
    })
    expect(result.current).toMatchObject({ available: true, missing: false })
  })

  it("stops on the second press", async () => {
    installBrowser("ru-RU")
    const { result } = renderHook(() => useSpeechOutput("Knock.", "ru"), {
      wrapper: serverWith(() => Promise.resolve(new Blob(["RIFF"]))),
    })
    act(() => result.current.toggle())
    await settle()
    act(() => result.current.toggle())
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled()
    expect(result.current.speaking).toBe(false)
  })

  it("reports a failure when the server cannot speak", async () => {
    installBrowser("ru-RU")
    const { result } = renderHook(() => useSpeechOutput("Knock.", "ru"), {
      wrapper: serverWith(() => Promise.reject(new Error("503"))),
    })
    act(() => result.current.toggle())
    await settle()
    expect(result.current).toMatchObject({ speaking: false, failed: true })
  })
})
