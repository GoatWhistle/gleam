import { render } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { RichMessage } from "@/shared/i18n"
import { richParts } from "@/shared/i18n/rich-message"
import { MonoText } from "@/shared/ui"

describe("RichMessage", () => {
  it("renders the marked value inside the given element and keeps the sentence", () => {
    const { container } = render(
      <p>
        <RichMessage
          messageKey="ticket:sent"
          values={{ ticket: "TKT-0007" }}
          parts={{ id: <MonoText /> }}
        />
      </p>,
    )
    const mono = container.querySelector("span")
    expect(mono?.textContent).toBe("TKT-0007")
    expect(container.textContent).toMatch(/^\S+ TKT-0007 \S+/)
    expect(container.textContent).not.toContain("<id>")
  })

  it("keeps the inner text of an unknown tag and the text around it", () => {
    expect(richParts("A <x>B</x> C", {})).toEqual(["A ", "B", " C"])
    expect(richParts("plain", {})).toEqual(["plain"])
  })
})
