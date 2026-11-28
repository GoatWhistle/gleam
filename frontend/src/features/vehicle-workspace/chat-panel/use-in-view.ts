import { useEffect, useState } from "react"

export function useInView(selector: string | null): boolean {
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const target = selector === null ? null : document.querySelector(selector)
    if (target === null || typeof IntersectionObserver === "undefined") {
      setInView(false)
      return
    }
    const observer = new IntersectionObserver((entries) => {
      setInView(entries.some((entry) => entry.isIntersecting))
    })
    observer.observe(target)
    return () => observer.disconnect()
  })
  return inView
}
