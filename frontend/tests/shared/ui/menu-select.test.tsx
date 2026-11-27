import { act, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { describe, expect, it, vi } from "vitest"
import { createI18n, LocaleProvider } from "@/shared/i18n"
import { MenuSelect } from "@/shared/ui"

const OPTIONS = [
  { value: "a", label: "Alpha", short: "A" },
  { value: "b", label: "Beta", short: "B" },
  { value: "c", label: "Gamma", short: "C" },
] as const

type Value = (typeof OPTIONS)[number]["value"]

function Harness({ onChange }: { readonly onChange: (value: Value) => void }) {
  const [value, setValue] = useState<Value>("a")
  return (
    <LocaleProvider instance={createI18n("en")}>
      <MenuSelect
        label="Pick"
        value={value}
        options={OPTIONS}
        onChange={(next) => {
          setValue(next)
          onChange(next)
        }}
      />
    </LocaleProvider>
  )
}

describe("MenuSelect", () => {
  it("opens on the chosen item, moves with arrows and returns focus after a pick", async () => {
    const changed = vi.fn()
    render(<Harness onChange={changed} />)
    const trigger = screen.getByRole("button", { name: /Pick/ })
    await userEvent.click(trigger)
    expect(trigger.getAttribute("aria-expanded")).toBe("true")
    expect(document.activeElement?.textContent).toContain("Alpha")
    await userEvent.keyboard("{ArrowDown}")
    expect(document.activeElement?.textContent).toContain("Beta")
    await userEvent.keyboard("{End}")
    expect(document.activeElement?.textContent).toContain("Gamma")
    await userEvent.keyboard("{Enter}")
    expect(changed).toHaveBeenCalledWith("c")
    expect(document.activeElement).toBe(trigger)
    expect(trigger.getAttribute("aria-expanded")).toBe("false")
  })

  it("closes on Escape and gives focus back to the trigger", async () => {
    render(<Harness onChange={() => undefined} />)
    const trigger = screen.getByRole("button", { name: /Pick/ })
    await userEvent.click(trigger)
    const menu = screen.getByRole("menu")
    act(() => {
      fireEvent.keyDown(menu, { key: "Escape" })
    })
    expect(trigger.getAttribute("aria-expanded")).toBe("false")
    expect(document.activeElement).toBe(trigger)
  })
})
