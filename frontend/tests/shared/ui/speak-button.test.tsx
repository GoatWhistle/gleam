import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { ServerVoiceContext } from "@/shared/hooks"
import { createI18n, LocaleProvider } from "@/shared/i18n"
import common from "@/shared/i18n/locales/en/common.json"
import { SpeakButton } from "@/shared/ui"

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

function installSynthesis(lang: string) {
  const voice = { lang, localService: true, name: lang, voiceURI: lang, default: true }
  vi.stubGlobal("speechSynthesis", {
    getVoices: () => [voice],
    speak: vi.fn(),
    cancel: vi.fn(),
    resume: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance)
}

function show(lang: string | null) {
  return render(
    <LocaleProvider instance={createI18n("en")}>
      <SpeakButton text="Torque 50" lang={lang} />
    </LocaleProvider>,
  )
}

describe("SpeakButton", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("reports the pressed state and names the next action, as in the catalog", async () => {
    installSynthesis("en-US")
    show("en")
    const button = screen.getByRole("button", { name: common.action.speak })
    expect(button.getAttribute("aria-pressed")).toBe("false")
    fireEvent.click(button)
    expect(button.getAttribute("aria-pressed")).toBe("true")
    expect(await screen.findByRole("button", { name: common.action.stopSpeaking })).toBe(button)
    fireEvent.click(button)
    expect(button.getAttribute("aria-pressed")).toBe("false")
  })

  it("starts speaking on its own once when asked to auto play", async () => {
    installSynthesis("en-US")
    const claim = vi.fn().mockReturnValueOnce(true).mockReturnValue(false)
    render(
      <LocaleProvider instance={createI18n("en")}>
        <SpeakButton text="Torque 50" lang="en" autoPlay={claim} />
      </LocaleProvider>,
    )
    expect(await screen.findByRole("button", { name: common.action.stopSpeaking })).toBeTruthy()
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1)
  })

  it("says so when the browser has no voice for the language", async () => {
    installSynthesis("en-US")
    show("uz")
    fireEvent.click(screen.getByRole("button", { name: common.action.speak }))
    expect(await screen.findByText(common.action.noVoice)).toBeTruthy()
  })

  it("says so when the server voice fails to speak", async () => {
    installSynthesis("en-US")
    const voice = { languages: ["en"], load: () => Promise.reject(new Error("503")) }
    render(
      <LocaleProvider instance={createI18n("en")}>
        <ServerVoiceContext value={voice}>
          <SpeakButton text="Torque 50" lang="en" />
        </ServerVoiceContext>
      </LocaleProvider>,
    )
    fireEvent.click(screen.getByRole("button", { name: common.action.speak }))
    expect(await screen.findByText(common.action.speechFailed)).toBeTruthy()
  })
})
