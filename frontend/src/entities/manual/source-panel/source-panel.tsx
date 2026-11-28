import { useState } from "react"
import { useTranslation } from "@/shared/i18n"
import { useLatched } from "@/shared/motion"
import { DataText, Dialog } from "@/shared/ui"
import type { SourceRef } from "../manual.queries"
import { PageStack } from "../page-stack/page-stack"

interface SourcePanelProps {
  readonly source: SourceRef | null
  readonly onClose: () => void
}

export function SourcePanel({ source, onClose }: SourcePanelProps) {
  const { t } = useTranslation()
  const open = source !== null
  const shown = useLatched(source, open)
  const [body, setBody] = useState<HTMLDivElement | null>(null)
  return (
    <Dialog
      open={open}
      layout="side"
      onClose={onClose}
      bodyRef={setBody}
      title={
        shown === null ? t("manual:title") : <DataText tagged={false}>{shown.manual}</DataText>
      }
      description={shown === null ? undefined : t("manual:pageRef", { page: shown.page })}
    >
      {shown === null ? null : (
        <PageStack key={`${shown.slug}-${shown.page.toString()}`} source={shown} scroller={body} />
      )}
    </Dialog>
  )
}
