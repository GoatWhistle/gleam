import { useTranslation } from "../../../i18n"
import { Icon } from "../../primitives/icon/icon"
import styles from "./close-button.module.css"

export interface CloseButtonProps {
  readonly onClick: () => void
  readonly label?: string | undefined
}

export function CloseButton({ onClick, label }: CloseButtonProps) {
  const { t } = useTranslation()
  const name = label ?? t("common:action.close")
  return (
    <button type="button" className={styles.close} onClick={onClick} aria-label={name} title={name}>
      <Icon name="close" />
    </button>
  )
}
