import { useTranslation } from "@/shared/i18n"
import { Skeleton } from "@/shared/ui"
import styles from "./fleet-loading.module.css"

const CARDS = ["engines", "faults", "timeline"]
const ROWS = ["first", "second", "third", "fourth", "fifth"]

interface FleetLoadingProps {
  readonly visible: boolean
}

export function FleetLoading({ visible }: FleetLoadingProps) {
  const { t } = useTranslation()
  return (
    <div className={styles.loading} role="status" aria-label={t("common:state.loading")}>
      {visible ? (
        <>
          <Skeleton shape="block" />
          <div className={styles.cards}>
            {CARDS.map((card) => (
              <Skeleton key={card} shape="block" />
            ))}
          </div>
          <Skeleton lines={ROWS.length} />
        </>
      ) : null}
    </div>
  )
}
