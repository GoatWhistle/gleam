import { type CSSProperties, type Ref, useState } from "react"
import type { components } from "@/shared/api"
import { useTranslation } from "@/shared/i18n"
import { ErrorState, Skeleton } from "@/shared/ui"
import { pageImageUrl, type SourceRef } from "../manual.queries"
import styles from "./page-sheet.module.css"

type QuoteRect = components["schemas"]["QuoteRect"]
export type SheetState = "loading" | "ready" | "failed"

function markStyle(rect: QuoteRect): CSSProperties {
  return {
    "--mark-x": rect.x,
    "--mark-y": rect.y,
    "--mark-width": rect.width,
    "--mark-height": rect.height,
  } as CSSProperties
}

interface PageSheetProps {
  readonly source: SourceRef
  readonly zoomed: boolean
  readonly rects?: readonly QuoteRect[]
  readonly markRef?: Ref<HTMLSpanElement>
  readonly onState?: (state: SheetState) => void
}

export function PageSheet({ source, zoomed, rects = [], markRef, onState }: PageSheetProps) {
  const { t } = useTranslation()
  const [state, setState] = useState<SheetState>("loading")
  const [attempt, setAttempt] = useState(0)
  const change = (next: SheetState) => {
    setState(next)
    onState?.(next)
  }
  if (state === "failed")
    return (
      <ErrorState
        icon="document"
        title={t("manual:imageUnavailable")}
        onRetry={() => {
          change("loading")
          setAttempt((value) => value + 1)
        }}
      />
    )
  return (
    <div className={styles.sheet} data-state={state} data-zoom={zoomed ? "in" : "out"}>
      {state === "ready" ? null : <Skeleton shape="block" className={styles.placeholder} />}
      <img
        key={attempt}
        className={styles.image}
        src={pageImageUrl(source)}
        alt={t("manual:imageAlt", { page: source.page, manual: source.manual })}
        decoding="async"
        loading="lazy"
        onLoad={() => change("ready")}
        onError={() => change("failed")}
      />
      {state === "ready"
        ? rects.map((rect, index) => (
            <span
              key={`${rect.x.toString()}-${rect.y.toString()}`}
              ref={index === 0 ? markRef : undefined}
              className={styles.mark}
              style={markStyle(rect)}
              aria-hidden="true"
            />
          ))
        : null}
    </div>
  )
}
