import { clsx } from "clsx"
import { type ReactNode, useCallback, useId, useRef, useState } from "react"
import { useInputModality, usePresence } from "../../../motion"
import { Icon, type IconName } from "../../primitives/icon/icon"
import styles from "./disclosure.module.css"

export interface DisclosureProps {
  readonly summary: ReactNode
  readonly icon?: IconName | undefined
  readonly defaultOpen?: boolean
  readonly className?: string | undefined
  readonly trailing?: ReactNode
  readonly collapseLabel?: string | undefined
  readonly children: ReactNode
}

export function Disclosure({
  summary,
  icon,
  defaultOpen = false,
  className,
  trailing,
  collapseLabel,
  children,
}: DisclosureProps) {
  const [open, setOpen] = useState(defaultOpen)
  const modality = useInputModality()
  const presence = usePresence(open, "--dur-exit", modality.instant)
  const contentId = useId()
  const moved = useRef(false)
  const atEnd = collapseLabel !== undefined && open
  const focusMoved = useCallback((node: HTMLButtonElement | null) => {
    if (node === null || !moved.current) return
    moved.current = false
    node.focus({ preventScroll: true })
  }, [])
  const trigger = (
    <button
      ref={focusMoved}
      type="button"
      className={styles.trigger}
      aria-expanded={open}
      aria-controls={contentId}
      onClick={() => {
        moved.current = collapseLabel !== undefined
        setOpen((value) => !value)
      }}
      onKeyDown={modality.onKeyDown}
      onPointerDown={modality.onPointerDown}
    >
      {icon === undefined ? null : <Icon name={icon} size="sm" />}
      <span className={styles.summary}>{atEnd ? collapseLabel : summary}</span>
      <Icon name="expand" size="sm" className={styles.chevron} />
    </button>
  )
  const bar =
    trailing === undefined ? (
      trigger
    ) : (
      <div className={styles.bar}>
        {trigger}
        {trailing}
      </div>
    )
  return (
    <div className={clsx(styles.disclosure, className)}>
      {atEnd ? null : bar}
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
      {atEnd ? bar : null}
    </div>
  )
}
