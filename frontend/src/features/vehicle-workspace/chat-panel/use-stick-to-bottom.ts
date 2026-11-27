import { type RefObject, useEffect } from "react"

const PINNED_GAP = 48

export function useStickToBottom(
  feed: RefObject<HTMLElement | null>,
  content: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    const scroller = feed.current
    const body = content.current
    if (scroller === null || body === null) return
    let pinned = true
    const track = () => {
      pinned = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < PINNED_GAP
    }
    const observer = new ResizeObserver(() => {
      if (pinned) scroller.scrollTop = scroller.scrollHeight
    })
    scroller.addEventListener("scroll", track, { passive: true })
    observer.observe(body)
    return () => {
      observer.disconnect()
      scroller.removeEventListener("scroll", track)
    }
  }, [feed, content])
}
