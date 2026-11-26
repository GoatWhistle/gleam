import { useLocation } from "react-router"
import { useTranslation } from "@/shared/i18n"
import { TabLinks } from "@/shared/ui"

export type WorkspacePanel = "chat" | "checks"

interface WorkspaceTabsProps {
  readonly vehicleId: string
  readonly active: WorkspacePanel
}

export function WorkspaceTabs({ vehicleId, active }: WorkspaceTabsProps) {
  const { t } = useTranslation()
  const { search } = useLocation()
  const base = `/vehicles/${encodeURIComponent(vehicleId)}`
  return (
    <TabLinks
      label={t("workspace:tabs.label")}
      items={[
        {
          key: "chat",
          to: `${base}${search}`,
          label: t("workspace:tabs.chat"),
          icon: "chat",
          current: active === "chat",
        },
        {
          key: "checks",
          to: `${base}/checks${search}`,
          label: t("workspace:tabs.checks"),
          icon: "history",
          current: active === "checks",
        },
      ]}
    />
  )
}
