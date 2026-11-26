import { Link } from "react-router"
import { useTranslation } from "@/shared/i18n"
import { Card, Icon } from "@/shared/ui"
import styles from "./inspection-link.module.css"

interface InspectionLinkProps {
  readonly to: string
}

export function InspectionLink({ to }: InspectionLinkProps) {
  const { t } = useTranslation()
  return (
    <Link className={styles.inspection} to={to} viewTransition>
      <div className={styles.frame}>
        <img src="/media/ignition-coil.webp" width="1440" height="960" alt="" />
        <span className={styles.sample}>{t("home:sample")}</span>
        <i className={styles.focus} aria-hidden="true" />
      </div>
      <Card
        as="div"
        variant="plain"
        className={styles.caption}
        title={t("home:inspection")}
        description={t("home:inspectionHint")}
        actions={<Icon name="forward" />}
      />
    </Link>
  )
}
