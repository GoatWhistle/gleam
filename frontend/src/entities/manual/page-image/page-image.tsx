import { type CSSProperties, useEffect, useRef, useState } from "react"
import type { components } from "@/shared/api"
import { useTranslation } from "@/shared/i18n"
import { Button, ErrorState, Icon, ScrollArea, Skeleton, TextButton } from "@/shared/ui"
import { pageImageUrl, type SourceRef, useQuoteMarks } from "../manual.queries"
import styles from "./page-image.module.css"

type QuoteRect = components["schemas"]["QuoteRect"]
type ImageState = "loading" | "ready" | "failed"

const FIT_SCROLL: ScrollIntoViewOptions = { block: "center" }
const ZOOM_SCROLL: ScrollIntoViewOptions = { block: "center", inline: "center" }

function markStyle(rect: QuoteRect): CSSProperties {
  return {
    "--mark-x": rect.x,
    "--mark-y": rect.y,
    "--mark-width": rect.width,
    "--mark-height": rect.height,
  } as CSSProperties
}

interface PageImageProps {
  readonly source: SourceRef
  readonly zoomed: boolean
  readonly onShowText: () => void
}

function MarkNote({ onShowText }: { readonly onShowText: () => void }) {
  const { t } = useTranslation()
  return (
    <p className={styles.note}>
      <Icon name="info" size="sm" />
      <span>{t("manual:markMissing")}</span>
      <TextButton onClick={onShowText}>{t("manual:showText")}</TextButton>
    </p>
  )
}

export function PageImage({ source, zoomed, onShowText }: PageImageProps) {
  const { t } = useTranslation()
  const [state, setState] = useState<ImageState>("loading")
  const [attempt, setAttempt] = useState(0)
  const marks = useQuoteMarks(source)
  const first = useRef<HTMLSpanElement>(null)
  const rects = marks.data?.rects ?? []
  const ready = state === "ready"
  const quoted = source.quote !== undefined && source.quote.trim() !== ""
  const missing = quoted && ready && (marks.isError || (marks.isSuccess && rects.length === 0))
  useEffect(() => {
    if (ready && rects.length > 0) first.current?.scrollIntoView(zoomed ? ZOOM_SCROLL : FIT_SCROLL)
  }, [ready, rects.length, zoomed])
  if (state === "failed")
    return (
      <div className={styles.failed}>
        <ErrorState
          icon="document"
          title={t("manual:imageUnavailable")}
          onRetry={() => {
            setState("loading")
            setAttempt((value) => value + 1)
          }}
        />
        <Button variant="secondary" icon="document" onClick={onShowText}>
          {t("manual:showText")}
        </Button>
      </div>
    )
  return (
    <div className={styles.view}>
      {missing ? <MarkNote onShowText={onShowText} /> : null}
      <ScrollArea className={styles.scroller}>
        <div className={styles.sheet} data-state={state} data-zoom={zoomed ? "in" : "out"}>
          {ready ? null : <Skeleton shape="block" className={styles.placeholder} />}
          <img
            key={attempt}
            className={styles.image}
            src={pageImageUrl(source)}
            alt={t("manual:imageAlt", { page: source.page, manual: source.manual })}
            decoding="async"
            onLoad={() => setState("ready")}
            onError={() => setState("failed")}
          />
          {ready
            ? rects.map((rect, index) => (
                <span
                  key={`${rect.x.toString()}-${rect.y.toString()}`}
                  ref={index === 0 ? first : undefined}
                  className={styles.mark}
                  style={markStyle(rect)}
                  aria-hidden="true"
                />
              ))
            : null}
        </div>
      </ScrollArea>
    </div>
  )
}
