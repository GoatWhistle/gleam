import { render } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { THEME_STORAGE_KEY } from "@/shared/theme"
import { ThemeProvider } from "@/shared/theme/theme-provider"

function darkSystem() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("dark"),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}

describe("ThemeProvider", () => {
  afterEach(() => {
    localStorage.clear()
    vi.unstubAllGlobals()
  })

  it("opens in the light theme even when the system is dark", () => {
    darkSystem()
    render(<ThemeProvider>{null}</ThemeProvider>)
    expect(document.documentElement.dataset.theme).toBe("light")
  })

  it("keeps the theme the user picked", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark")
    render(<ThemeProvider>{null}</ThemeProvider>)
    expect(document.documentElement.dataset.theme).toBe("dark")
  })
})
