import { useTranslation } from "@/shared/i18n"
import { Chip } from "@/shared/ui"

interface CitationChipProps {
  readonly manual: string
  readonly page: number
  readonly onOpen?: (() => void) | undefined
}

export function CitationChip({ manual, page, onOpen }: CitationChipProps) {
  const { t } = useTranslation()
  return (
    <Chip
      icon="document"
      onClick={onOpen}
      title={onOpen === undefined ? undefined : t("manual:open")}
    >
      {t("manual:chip", { manual, page })}
    </Chip>
  )
}
