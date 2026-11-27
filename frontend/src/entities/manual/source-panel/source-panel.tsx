import { useState } from "react"
import { useTranslation } from "@/shared/i18n"
import { useLatched } from "@/shared/motion"
import { Button, DataText, Dialog, Segmented } from "@/shared/ui"
import type { SourceRef } from "../manual.queries"
import { PageStack } from "../page-stack/page-stack"
import { PageText } from "../page-text/page-text"
import styles from "./source-panel.module.css"

type PageView = "image" | "text"

const VIEWS: readonly PageView[] = ["image", "text"]

function SourceBody({ source }: { readonly source: SourceRef }) {
  const { t } = useTranslation()
  const [view, setView] = useState<PageView>("image")
  const [zoomed, setZoomed] = useState(false)
  return (
    <div className={styles.body}>
      <div className={styles.tools}>
        <Segmented
          label={t("manual:view.label")}
          value={view}
          onChange={setView}
          options={VIEWS.map((value) => ({
            value,
            label: t(value === "image" ? "manual:view.image" : "manual:view.text"),
            icon: value === "image" ? "document" : "manual",
          }))}
        />
        {view === "image" ? (
          <Button
            variant="ghost"
            size="compact"
            icon={zoomed ? "minus" : "plus"}
            onClick={() => setZoomed((value) => !value)}
          >
            {t(zoomed ? "manual:zoomOut" : "manual:zoomIn")}
          </Button>
        ) : null}
      </div>
      {view === "image" ? (
        <PageStack source={source} zoomed={zoomed} onShowText={() => setView("text")} />
      ) : (
        <PageText source={source} />
      )}
    </div>
  )
}

interface SourcePanelProps {
  readonly source: SourceRef | null
  readonly onClose: () => void
}

export function SourcePanel({ source, onClose }: SourcePanelProps) {
  const { t } = useTranslation()
  const open = source !== null
  const shown = useLatched(source, open)
  return (
    <Dialog
      open={open}
      layout="side"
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
      {shown === null ? null : (
        <SourceBody key={`${shown.slug}-${shown.page.toString()}`} source={shown} />
      )}
    </Dialog>
  )
}
