import { Outlet, ScrollRestoration, useLocation } from "react-router"
import { useTranslation } from "@/shared/i18n"
import { AppHeader } from "../app-header/app-header"
import { isVehicleRoute } from "../app-sections"
import { TabBar } from "../tab-bar/tab-bar"
import styles from "./root-layout.module.css"
import { useRouteFocus } from "./use-route-focus"
import { useRouteMotion } from "./use-route-motion"

export function RootLayout() {
  const { t } = useTranslation()
  useRouteFocus()
  const { surface, transitioning } = useRouteMotion()
  const { pathname } = useLocation()
  const tabs = !isVehicleRoute(pathname)
  return (
    <div className={styles.shell} data-tab-bar={tabs || undefined}>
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
      {tabs ? <TabBar /> : null}
      <ScrollRestoration />
    </div>
  )
}
