import { type RefObject, useEffect } from "react"

const PINNED_GAP = 48

function scrollerOf(feed: HTMLElement): HTMLElement {
  if (getComputedStyle(feed).overflowY !== "visible") return feed
  return document.scrollingElement instanceof HTMLElement
    ? document.scrollingElement
    : document.documentElement
}

export function useStickToBottom(
  feed: RefObject<HTMLElement | null>,
  content: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    const own = feed.current
    const body = content.current
    if (own === null || body === null) return
    let pinned = true
    const track = () => {
      const scroller = scrollerOf(own)
      pinned = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < PINNED_GAP
    }
    const observer = new ResizeObserver(() => {
      if (!pinned) return
      const scroller = scrollerOf(own)
      scroller.scrollTop = scroller.scrollHeight
    })
    own.addEventListener("scroll", track, { passive: true })
    window.addEventListener("scroll", track, { passive: true })
    observer.observe(body)
    return () => {
      observer.disconnect()
      own.removeEventListener("scroll", track)
      window.removeEventListener("scroll", track)
    }
  }, [feed, content])
}
