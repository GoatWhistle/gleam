import { useLocation, useNavigate } from "react-router"
import { useTranslation } from "@/shared/i18n"
import { Button, ButtonLink, Icon, PageHeader } from "@/shared/ui"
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
        <PageHeader
          title={t("common:notFound.title")}
          description={t("common:notFound.description")}
        />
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
      <aside className={styles.help}>
        <p>{t("common:notFound.help")}</p>
        <ButtonLink to="/" variant="secondary" icon="vehicle">
          {t("common:shell.garage")}
        </ButtonLink>
        <ButtonLink to="/fleet" variant="secondary" icon="fleet">
          {t("common:shell.fleet")}
        </ButtonLink>
        <ButtonLink to="/inspection" variant="secondary" icon="camera">
          {t("common:shell.inspection")}
        </ButtonLink>
      </aside>
    </section>
  )
}
