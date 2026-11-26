import { NotFoundRecovery } from "@/features/not-found-recovery"
import { useDocumentTitle, useTranslation } from "@/shared/i18n"

export function NotFoundPage() {
  const { t } = useTranslation()
  useDocumentTitle(t("common:notFound.title"))
  return <NotFoundRecovery />
}
