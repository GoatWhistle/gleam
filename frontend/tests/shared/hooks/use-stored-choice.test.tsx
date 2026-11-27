import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import { useStoredChoice } from "@/shared/hooks"

const KEY = "test-choice"
const ALLOWED = ["ru-RU", "uz-UZ"] as const

describe("useStoredChoice", () => {
  beforeEach(() => window.localStorage.clear())

  it("falls back when nothing or an unknown value is stored", () => {
    window.localStorage.setItem(KEY, "xx")
    const { result } = renderHook(() => useStoredChoice(KEY, ALLOWED, "ru-RU"))
    expect(result.current[0]).toBe("ru-RU")
  })

  it("keeps a choice across mounts", () => {
    const first = renderHook(() => useStoredChoice(KEY, ALLOWED, "ru-RU"))
    act(() => first.result.current[1]("uz-UZ"))
    expect(first.result.current[0]).toBe("uz-UZ")
    const second = renderHook(() => useStoredChoice(KEY, ALLOWED, "ru-RU"))
    expect(second.result.current[0]).toBe("uz-UZ")
  })
})
