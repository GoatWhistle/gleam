import { act, renderHook } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { Message } from "@/entities/vehicle"
import { useVoiceReply } from "@/features/vehicle-workspace/chat-panel/use-voice-reply"

function message(id: string, role: Message["role"]): Message {
  return { id, role } as Message
}

describe("useVoiceReply", () => {
  it("speaks the first reply after a voice question once", () => {
    const start = [message("m1", "technician"), message("m2", "gleam")]
    const { result, rerender } = renderHook(({ messages }) => useVoiceReply(messages), {
      initialProps: { messages: start },
    })
    act(() => result.current.onAsk(true))
    expect(result.current.autoSpeak).toBeUndefined()
    rerender({ messages: [...start, message("m3", "technician"), message("m4", "gleam")] })
    expect(result.current.autoSpeak?.id).toBe("m4")
    let first = false
    act(() => {
      first = result.current.autoSpeak?.claim() ?? false
    })
    expect(first).toBe(true)
    expect(result.current.autoSpeak).toBeUndefined()
  })

  it("stays silent after a typed question", () => {
    const start = [message("m1", "gleam")]
    const { result, rerender } = renderHook(({ messages }) => useVoiceReply(messages), {
      initialProps: { messages: start },
    })
    act(() => result.current.onAsk(false))
    rerender({ messages: [...start, message("m2", "technician"), message("m3", "gleam")] })
    expect(result.current.autoSpeak).toBeUndefined()
  })
})
