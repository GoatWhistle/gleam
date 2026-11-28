import { useEffect, useState } from "react"
import { useTranslation } from "@/shared/i18n"
import { prefersReducedMotion } from "@/shared/motion"
import { Button } from "@/shared/ui"
import styles from "./quote-return.module.css"

interface QuoteReturnProps {
  readonly find: () => HTMLElement | null
  readonly scroller: HTMLElement | null
  readonly ready: boolean
}

export function QuoteReturn({ find, scroller, ready }: QuoteReturnProps) {
  const { t } = useTranslation()
  const [away, setAway] = useState(false)
  useEffect(() => {
    const node = find()
    if (!ready || node === null || scroller === null) return
    const observer = new IntersectionObserver(
      ([entry]) => setAway(entry !== undefined && !entry.isIntersecting),
      { root: scroller },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [find, scroller, ready])
  if (!away) return null
  const label = t("manual:backToQuote")
  return (
    <Button
      variant="secondary"
      size="compact"
      icon="locate"
      className={styles.back}
      aria-label={label}
      title={label}
      onClick={() =>
        find()?.scrollIntoView({
          block: "center",
          inline: "center",
          behavior: prefersReducedMotion() ? "auto" : "smooth",
        })
      }
    >
      <span className="visually-hidden">{label}</span>
    </Button>
  )
}
