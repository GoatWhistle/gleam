import { type ReactNode, useCallback, useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { motionMs, usePresence } from "../../../motion"
import { Icon, type IconName } from "../../primitives/icon/icon"
import { CloseButton } from "../close-button/close-button"
import styles from "./toast.module.css"

const NOTICE_SPAN = 2.5

export interface ToastProps {
  readonly open: boolean
  readonly icon: IconName
  readonly title: ReactNode
  readonly children?: ReactNode
  readonly onClose: () => void
}

export function Toast({ open, icon, title, children, onClose }: ToastProps) {
  const presence = usePresence(open, "--dur-exit")
  const timer = useRef<number | undefined>(undefined)
  const dismiss = useRef(onClose)
  useEffect(() => {
    dismiss.current = onClose
  }, [onClose])
  const start = useCallback(() => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(
      () => dismiss.current(),
      motionMs("--delay-feedback") * NOTICE_SPAN,
    )
  }, [])
  const stop = () => window.clearTimeout(timer.current)
  useEffect(() => {
    if (!open) return
    start()
    return () => window.clearTimeout(timer.current)
  }, [open, start])
  if (!presence.mounted) return null
  return createPortal(
    <div
      className={styles.toast}
      role="status"
      data-state={presence.state}
      onTransitionEnd={presence.onTransitionEnd}
      onPointerEnter={stop}
      onPointerLeave={start}
    >
      <Icon name={icon} className={styles.icon} />
      <div className={styles.text}>
        <p className={styles.title}>{title}</p>
        {children}
      </div>
      <CloseButton onClick={onClose} />
    </div>,
    document.body,
  )
}
