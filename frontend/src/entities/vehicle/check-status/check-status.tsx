import { useTranslation } from "@/shared/i18n"
import { StatusBadge, type StatusSize } from "@/shared/ui"
import { CHECK_STATE_ICON, CHECK_STATE_LABEL, CHECK_STATE_TONE, checkState } from "../check-state"
import type { CheckSummary } from "../vehicle.types"

interface CheckStatusProps {
  readonly check: CheckSummary | null | undefined
  readonly size?: StatusSize
}

export function CheckStatus({ check, size = "regular" }: CheckStatusProps) {
  const { t } = useTranslation()
  const state = checkState(check)
  return (
    <StatusBadge tone={CHECK_STATE_TONE[state]} icon={CHECK_STATE_ICON[state]} size={size}>
      {t(CHECK_STATE_LABEL[state])}
    </StatusBadge>
  )
}
