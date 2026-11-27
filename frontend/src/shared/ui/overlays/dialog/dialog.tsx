import { clsx } from "clsx"
import { type ReactNode, type Ref, useId, useLayoutEffect, useRef } from "react"
import { usePresence } from "../../../motion"
import { ScrollArea } from "../../layout/scroll-area/scroll-area"
import { CloseButton } from "../close-button/close-button"
import styles from "./dialog.module.css"

export type DialogLayout = "card" | "sheet" | "side"

const LAYOUT_CLASS: Readonly<Record<DialogLayout, string | undefined>> = {
  card: undefined,
  sheet: styles.sheet,
  side: styles.side,
}

export interface DialogProps {
  readonly open: boolean
  readonly layout?: DialogLayout
  readonly onClose: () => void
  readonly title: ReactNode
  readonly description?: ReactNode
  readonly footer?: ReactNode
  readonly className?: string | undefined
  readonly bodyRef?: Ref<HTMLDivElement>
  readonly children: ReactNode
}

export function Dialog({
  open,
  layout = "card",
  onClose,
  title,
  description,
  footer,
  className,
  bodyRef,
  children,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const titleId = useId()
  const presence = usePresence(open, "--dur-exit")
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (dialog === null) return
    if (presence.mounted && !dialog.open) {
      dialog.showModal()
      headingRef.current?.focus()
    }
    if (!presence.mounted && dialog.open) dialog.close()
  }, [presence.mounted])
  return (
    <dialog
      ref={dialogRef}
      className={clsx(styles.dialog, LAYOUT_CLASS[layout], className)}
      aria-labelledby={titleId}
      data-state={presence.state}
      data-motion="fade"
      onAnimationEnd={presence.onAnimationEnd}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      {presence.mounted ? (
        <div className={styles.panel}>
          <header className={styles.header}>
            <hgroup className={styles.heading}>
              <h2 id={titleId} ref={headingRef} tabIndex={-1} className={styles.title}>
                {title}
              </h2>
              {description === undefined ? null : (
                <p className={styles.description}>{description}</p>
              )}
            </hgroup>
            <CloseButton onClick={onClose} />
          </header>
          <ScrollArea ref={bodyRef ?? null} className={styles.body}>
            {children}
          </ScrollArea>
          {footer === undefined ? null : <footer className={styles.footer}>{footer}</footer>}
        </div>
      ) : null}
    </dialog>
  )
}
