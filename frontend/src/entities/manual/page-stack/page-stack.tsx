import { useEffect, useRef, useState } from "react"
import { useTranslation } from "@/shared/i18n"
import { Icon, ScrollArea, StatusBadge, TextButton } from "@/shared/ui"
import { type SourceRef, useManualPage, useQuoteMarks } from "../manual.queries"
import { PageSheet, type SheetState } from "../page-sheet/page-sheet"
import styles from "./page-stack.module.css"

const FIT_SCROLL: ScrollIntoViewOptions = { block: "center" }
const ZOOM_SCROLL: ScrollIntoViewOptions = { block: "center", inline: "center" }
const PAGE_SCROLL: ScrollIntoViewOptions = { block: "start" }

interface PageStackProps {
  readonly source: SourceRef
  readonly zoomed: boolean
  readonly onShowText: () => void
}

function neighbours(source: SourceRef, total: number | undefined): readonly SourceRef[] {
  const pages = [source.page - 1, source.page, source.page + 1].filter(
    (page) => page >= 1 && (total === undefined ? page <= source.page : page <= total),
  )
  return pages.map((page) =>
    page === source.page ? source : { manual: source.manual, slug: source.slug, page },
  )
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

export function PageStack({ source, zoomed, onShowText }: PageStackProps) {
  const { t } = useTranslation()
  const page = useManualPage(source)
  const marks = useQuoteMarks(source)
  const [state, setState] = useState<SheetState>("loading")
  const current = useRef<HTMLLIElement>(null)
  const mark = useRef<HTMLSpanElement>(null)
  const rects = marks.data?.rects ?? []
  const ready = state === "ready"
  const quoted = source.quote !== undefined && source.quote.trim() !== ""
  const missing = quoted && ready && (marks.isError || (marks.isSuccess && rects.length === 0))
  useEffect(() => {
    if (!ready) return
    if (rects.length > 0) mark.current?.scrollIntoView(zoomed ? ZOOM_SCROLL : FIT_SCROLL)
    else current.current?.scrollIntoView(PAGE_SCROLL)
  }, [ready, rects.length, zoomed])
  return (
    <div className={styles.view}>
      {missing ? <MarkNote onShowText={onShowText} /> : null}
      <ScrollArea className={styles.scroller}>
        <ol className={styles.pages}>
          {neighbours(source, page.data?.pages).map((item) => {
            const cited = item.page === source.page
            return (
              <li
                key={item.page}
                ref={cited ? current : undefined}
                className={styles.page}
                data-cited={cited || undefined}
                aria-current={cited ? "page" : undefined}
              >
                <p className={styles.label}>
                  <span>{t("manual:pageRef", { page: item.page })}</span>
                  {cited ? (
                    <StatusBadge tone="agent" icon={source.figure ? "document" : "manual"}>
                      {t(source.figure ? "manual:citedFigure" : "manual:cited")}
                    </StatusBadge>
                  ) : null}
                </p>
                <PageSheet
                  source={item}
                  zoomed={zoomed}
                  {...(cited ? { rects, markRef: mark, onState: setState } : {})}
                />
              </li>
            )
          })}
        </ol>
      </ScrollArea>
    </div>
  )
}
