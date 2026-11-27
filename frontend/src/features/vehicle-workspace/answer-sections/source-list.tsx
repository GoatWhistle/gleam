import { excerpt, type SourceRef } from "@/entities/manual"
import type { Citation } from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { DataText, TextButton } from "@/shared/ui"
import styles from "./source-list.module.css"

interface SourceListProps {
  readonly sources: readonly Citation[]
  readonly quotes: boolean
  readonly onOpen: (source: SourceRef) => void
}

function byManual(sources: readonly Citation[]): Citation[][] {
  const groups = new Map<string, Citation[]>()
  for (const item of sources) groups.set(item.slug, [...(groups.get(item.slug) ?? []), item])
  return [...groups.values()].map((items) => items.toSorted((a, b) => a.pdf_page - b.pdf_page))
}

export function SourceList({ sources, quotes, onOpen }: SourceListProps) {
  const { t } = useTranslation()
  const reference = (item: Citation) => (
    <TextButton
      key={item.pdf_page}
      variant="reference"
      icon="document"
      title={t("manual:refTitle", { manual: item.manual, page: item.pdf_page })}
      onClick={() =>
        onOpen({
          manual: item.manual,
          slug: item.slug,
          page: item.pdf_page,
          quote: item.quote,
          figure: item.figure,
        })
      }
    >
      {t("manual:pageRef", { page: item.pdf_page })}
    </TextButton>
  )
  return (
    <ul className={styles.sources}>
      {byManual(sources).map((items) => (
        <li key={items[0]?.slug} className={styles.document}>
          <DataText tagged={false} className={styles.name}>
            {items[0]?.manual}
          </DataText>
          {quotes ? (
            <ul className={styles.excerpts}>
              {items.map((item) => (
                <li key={item.pdf_page} className={styles.excerpt}>
                  {reference(item)}
                  <DataText as="p" tagged={false} className={styles.quote}>
                    {excerpt(item.quote)}
                  </DataText>
                </li>
              ))}
            </ul>
          ) : (
            <span className={styles.pages}>{items.map(reference)}</span>
          )}
        </li>
      ))}
    </ul>
  )
}
