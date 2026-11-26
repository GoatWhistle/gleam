import { useEffect, useRef } from "react"
import { useErrorText, useTranslation } from "@/shared/i18n"
import { useLatched } from "@/shared/motion"
import { Banner, Button, DataText, Dialog, ErrorState, Skeleton, StatusBadge } from "@/shared/ui"
import { type SourceRef, useManualPage } from "../manual.queries"
import { highlightQuote } from "../page-highlight"
import styles from "./source-dialog.module.css"

interface SourceDialogProps {
  readonly source: SourceRef | null
  readonly onClose: () => void
}

function PageBody({ source }: { readonly source: SourceRef }) {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const query = useManualPage(source)
  const marked = useRef<HTMLElement>(null)
  const loaded = query.data !== undefined
  useEffect(() => {
    if (loaded) marked.current?.scrollIntoView({ block: "center" })
  }, [loaded])
  if (query.isPending)
    return (
      <div role="status" aria-label={t("common:state.loading")} className={styles.loading}>
        <Skeleton lines={6} />
      </div>
    )
  if (query.isError)
    return (
      <ErrorState
        icon="document"
        title={t("manual:unavailable")}
        description={errorText(query.error)}
        onRetry={() => void query.refetch()}
        retryPending={query.isFetching}
      />
    )
  const page = query.data
  const parts = highlightQuote(page.text, source.quote)
  const found = parts.some((part) => part.marked)
  return (
    <>
      <div className={styles.flags}>
        {page.ocr ? (
          <StatusBadge tone="neutral" icon="info">
            {t("manual:ocr")}
          </StatusBadge>
        ) : null}
        {page.figure ? (
          <StatusBadge tone="neutral" icon="document">
            {t("manual:figure")}
          </StatusBadge>
        ) : null}
      </div>
      {source.quote !== undefined && !found ? (
        <Banner tone="info" icon="info">
          {t("manual:quoteMissing")}
        </Banner>
      ) : null}
      <DataText as="div" className={styles.page}>
        {parts.map((part, index) =>
          part.marked ? (
            <mark
              key={`mark-${index.toString()}`}
              ref={parts.findIndex((item) => item.marked) === index ? marked : undefined}
              className={styles.mark}
            >
              {part.text}
            </mark>
          ) : (
            <span key={`text-${index.toString()}`}>{part.text}</span>
          ),
        )}
      </DataText>
    </>
  )
}

export function SourceDialog({ source, onClose }: SourceDialogProps) {
  const { t } = useTranslation()
  const open = source !== null
  const shown = useLatched(source, open)
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        shown === null ? t("manual:title") : <DataText tagged={false}>{shown.manual}</DataText>
      }
      description={shown === null ? undefined : t("manual:page", { page: shown.page })}
      footer={
        <Button variant="secondary" icon="back" onClick={onClose}>
          {t("manual:back")}
        </Button>
      }
    >
      {shown === null ? null : <PageBody source={shown} />}
    </Dialog>
  )
}
