import { Link, useLocation, useNavigate } from "react-router"
import { useTranslation } from "@/shared/i18n"
import { Button, ButtonLink, Icon, type IconName } from "@/shared/ui"
import styles from "./not-found-recovery.module.css"

interface Destination {
  readonly to: string
  readonly key: "garage" | "fleet" | "inspection"
  readonly icon: IconName
}

const DESTINATIONS: readonly Destination[] = [
  { to: "/", key: "garage", icon: "vehicle" },
  { to: "/fleet", key: "fleet", icon: "fleet" },
  { to: "/inspection", key: "inspection", icon: "camera" },
]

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
      <nav className={styles.destinations} aria-label={t("common:notFound.help")}>
        <p className={styles.help}>{t("common:notFound.help")}</p>
        {DESTINATIONS.map((item) => (
          <Link key={item.key} to={item.to} viewTransition className={styles.destination}>
            <Icon name={item.icon} size="md" className={styles.destinationIcon} />
            <span>{t(`common:shell.${item.key}`)}</span>
            <Icon name="chevron" size="md" className={styles.chevron} />
          </Link>
        ))}
      </nav>
    </section>
  )
}
