import type { ReactNode } from "react"
import { Icon } from "../icon/icon"
import type { IconName } from "../icon/icons"
import styles from "./text-button.module.css"

export type TextButtonVariant = "link" | "reference"

const VARIANT_CLASS: Readonly<Record<TextButtonVariant, string | undefined>> = {
  link: styles.link,
  reference: styles.reference,
}

export interface TextButtonProps {
  readonly onClick: () => void
  readonly title?: string | undefined
  readonly variant?: TextButtonVariant
  readonly icon?: IconName | undefined
  readonly children: ReactNode
}

export function TextButton({ onClick, title, variant = "link", icon, children }: TextButtonProps) {
  return (
    <button type="button" className={VARIANT_CLASS[variant]} onClick={onClick} title={title}>
      {icon === undefined ? null : <Icon name={icon} size="sm" className={styles.icon} />}
      {children}
    </button>
  )
}
