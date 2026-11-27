import { Garage } from "@/features/garage"
import { useDocumentTitle } from "@/shared/i18n"
import styles from "./home-page.module.css"

export function HomePage() {
  useDocumentTitle(null)
  return (
    <div className={styles.page}>
      <Garage />
    </div>
  )
}
