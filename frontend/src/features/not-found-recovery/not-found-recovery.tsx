import { useLocation, useNavigate } from "react-router"
import { useTranslation } from "@/shared/i18n"
import { Button, ButtonLink, Icon } from "@/shared/ui"
import styles from "./not-found-recovery.module.css"

export function NotFoundRecovery() {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const goBack = () => {
    const state = window.history.state as Record<string, unknown> | null
    if (typeof state?.idx === "number" && state.idx > 0) navigate(-1)
    else navigate("/", { replace: true, viewTransition: true })
  }

  return (
    <section className={styles.page}>
      <div className={styles.content}>
        <span className={styles.code}>{t("common:notFound.code")}</span>
        <h1 className={styles.title} tabIndex={-1}>
          {t("common:notFound.title")}
        </h1>
        <p className={styles.description}>{t("common:notFound.description")}</p>
        <div className={styles.path}>
          <Icon name="link" size="sm" />
          <code>{location.pathname}</code>
        </div>
        <div className={styles.actions}>
          <ButtonLink to="/" icon="home">
            {t("common:action.home")}
          </ButtonLink>
          <Button variant="secondary" icon="back" onClick={goBack}>
            {t("common:action.back")}
          </Button>
        </div>
      </div>
    </section>
  )
}
