import { useTranslation } from "@/shared/i18n"
import { Skeleton } from "@/shared/ui"
import styles from "./fleet-loading.module.css"

const ROWS = 6

interface FleetLoadingProps {
  readonly visible: boolean
}

export function FleetLoading({ visible }: FleetLoadingProps) {
  const { t } = useTranslation()
  return (
    <div className={styles.loading} role="status" aria-label={t("common:state.loading")}>
      {visible ? (
        <>
          <Skeleton shape="line" />
          <Skeleton lines={ROWS} />
        </>
      ) : null}
    </div>
  )
}
