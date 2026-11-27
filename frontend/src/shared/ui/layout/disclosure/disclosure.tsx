import { clsx } from "clsx"
import { type ReactNode, useId, useState } from "react"
import { useInputModality, usePresence } from "../../../motion"
import { Icon, type IconName } from "../../primitives/icon/icon"
import styles from "./disclosure.module.css"

export interface DisclosureProps {
  readonly summary: ReactNode
  readonly icon?: IconName | undefined
  readonly defaultOpen?: boolean
  readonly className?: string | undefined
  readonly trailing?: ReactNode
  readonly children: ReactNode
}

export function Disclosure({
  summary,
  icon,
  defaultOpen = false,
  className,
  trailing,
  children,
}: DisclosureProps) {
  const [open, setOpen] = useState(defaultOpen)
  const modality = useInputModality()
  const presence = usePresence(open, "--dur-exit", modality.instant)
  const contentId = useId()
  const trigger = (
    <button
      type="button"
      className={styles.trigger}
      aria-expanded={open}
      aria-controls={contentId}
      onClick={() => setOpen((value) => !value)}
      onKeyDown={modality.onKeyDown}
      onPointerDown={modality.onPointerDown}
    >
      {icon === undefined ? null : <Icon name={icon} size="sm" />}
      <span className={styles.summary}>{summary}</span>
      <Icon name="expand" size="sm" className={styles.chevron} />
    </button>
  )
  return (
    <div className={clsx(styles.disclosure, className)}>
      {trailing === undefined ? (
        trigger
      ) : (
        <div className={styles.bar}>
          {trigger}
          {trailing}
        </div>
      )}
      <div
        id={contentId}
        className={styles.content}
        data-state={presence.state}
        data-instant={modality.instant || undefined}
        hidden={!presence.mounted}
        onTransitionEnd={presence.onTransitionEnd}
      >
        {presence.mounted ? children : null}
      </div>
    </div>
  )
}
