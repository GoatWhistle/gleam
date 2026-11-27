import { useState } from "react"
import { useTranslation } from "@/shared/i18n"
import { Icon, MediaButton, ScrollArea } from "@/shared/ui"
import { pageImageUrl, type SourceRef } from "../manual.queries"
import styles from "./figure-strip.module.css"

type ThumbnailState = "loading" | "ready" | "failed"

interface FigureStripProps {
  readonly figures: readonly SourceRef[]
  readonly onOpen: (source: SourceRef) => void
}

function Preview({ figure }: { readonly figure: SourceRef }) {
  const [state, setState] = useState<ThumbnailState>("loading")
  return (
    <span className={styles.frame} data-state={state}>
      {state === "failed" ? (
        <Icon name="document" />
      ) : (
        <img
          className={styles.image}
          src={pageImageUrl(figure)}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={() => setState("ready")}
          onError={() => setState("failed")}
        />
      )}
    </span>
  )
}

export function FigureStrip({ figures, onOpen }: FigureStripProps) {
  const { t } = useTranslation()
  if (figures.length === 0) return null
  return (
    <section className={styles.strip} aria-label={t("manual:figures")}>
      <p className={styles.label}>{t("manual:figures")}</p>
      <ScrollArea className={styles.scroller}>
        <ul className={styles.list}>
          {figures.map((figure) => (
            <li key={`${figure.slug}-${figure.page.toString()}`} className={styles.item}>
              <MediaButton
                className={styles.figure}
                media={<Preview figure={figure} />}
                caption={t("manual:figureRef", { page: figure.page })}
                label={t("manual:figureOpen", { page: figure.page, manual: figure.manual })}
                onClick={() => onOpen(figure)}
              />
            </li>
          ))}
        </ul>
      </ScrollArea>
    </section>
  )
}
