import { Outlet, ScrollRestoration } from "react-router"
import { useTranslation } from "@/shared/i18n"
import { AppHeader } from "../app-header/app-header"
import styles from "./root-layout.module.css"
import { useRouteFocus } from "./use-route-focus"
import { useRouteMotion } from "./use-route-motion"

export function RootLayout() {
  const { t } = useTranslation()
  useRouteFocus()
  const { surface, transitioning } = useRouteMotion()
  return (
    <div className={styles.shell}>
      <a className={styles.skip} href="#main">
        {t("common:shell.skip")}
      </a>
      <AppHeader />
      <main
        ref={surface}
        id="main"
        tabIndex={-1}
        className={styles.main}
        data-screen-surface={transitioning}
      >
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  )
}
