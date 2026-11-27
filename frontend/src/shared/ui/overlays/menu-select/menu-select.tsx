import { clsx } from "clsx"
import {
  type CSSProperties,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react"
import { createPortal } from "react-dom"
import { useTranslation } from "../../../i18n"
import { useLatched, usePresence } from "../../../motion"
import { Button } from "../../primitives/button/button"
import { Icon } from "../../primitives/icon/icon"
import styles from "./menu-select.module.css"

export interface MenuOption<T extends string> {
  readonly value: T
  readonly label: string
  readonly short: string
}

export interface MenuSelectProps<T extends string> {
  readonly label: string
  readonly value: T
  readonly options: readonly MenuOption<T>[]
  readonly onChange: (value: T) => void
  readonly disabled?: boolean
  readonly className?: string | undefined
}

interface Placement {
  readonly side: "top" | "bottom"
  readonly align: "start" | "end"
  readonly style: CSSProperties
}

const ITEM_ESTIMATE = 48

function placementOf(trigger: HTMLElement, count: number): Placement {
  const rect = trigger.getBoundingClientRect()
  const side = window.innerHeight - rect.bottom < count * ITEM_ESTIMATE ? "top" : "bottom"
  const align = rect.left > window.innerWidth / 2 ? "end" : "start"
  return {
    side,
    align,
    style: {
      "--menu-top": `${rect.bottom.toString()}px`,
      "--menu-bottom": `${(window.innerHeight - rect.top).toString()}px`,
      "--menu-left": `${rect.left.toString()}px`,
      "--menu-right": `${(window.innerWidth - rect.right).toString()}px`,
    } as CSSProperties,
  }
}

function moveFocus(list: HTMLElement, key: string): boolean {
  const items = [...list.querySelectorAll<HTMLButtonElement>("[role='menuitemradio']")]
  const index = items.indexOf(document.activeElement as HTMLButtonElement)
  const last = items.length - 1
  const next: Readonly<Record<string, number>> = {
    ArrowDown: index >= last ? 0 : index + 1,
    ArrowUp: index <= 0 ? last : index - 1,
    Home: 0,
    End: last,
  }
  const target = next[key]
  if (target === undefined) return false
  items[target]?.focus()
  return true
}

export function MenuSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled = false,
  className,
}: MenuSelectProps<T>) {
  const { t } = useTranslation()
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [placement, setPlacement] = useState<Placement | null>(null)
  const open = placement !== null
  const presence = usePresence(open, "--dur-fast-exit")
  const shown = useLatched(placement, open)
  const current = options.find((option) => option.value === value) ?? options[0]
  const close = useCallback((restore: boolean) => {
    setPlacement(null)
    if (restore) trigger.current?.focus()
  }, [])
  useEffect(() => {
    if (!open) return
    list.current?.querySelector<HTMLButtonElement>("[aria-checked='true']")?.focus()
    const outside = (event: PointerEvent) => {
      const target = event.target as Node
      if (!list.current?.contains(target) && !trigger.current?.contains(target)) close(false)
    }
    const dismiss = () => close(false)
    document.addEventListener("pointerdown", outside)
    window.addEventListener("resize", dismiss)
    return () => {
      document.removeEventListener("pointerdown", outside)
      window.removeEventListener("resize", dismiss)
    }
  }, [open, close])
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault()
      close(true)
      return
    }
    if (event.key === "Tab") {
      close(false)
      return
    }
    if (list.current !== null && moveFocus(list.current, event.key)) event.preventDefault()
  }
  if (current === undefined) return null
  return (
    <>
      <Button
        ref={trigger}
        variant="ghost"
        size="compact"
        className={clsx(styles.trigger, className)}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={t("common:menu.current", { label, value: current.label })}
        title={label}
        onClick={() =>
          open
            ? close(true)
            : setPlacement(placementOf(trigger.current ?? document.body, options.length))
        }
      >
        <span className={styles.short}>{current.short}</span>
        <Icon name="expand" size="sm" className={styles.chevron} />
      </Button>
      {presence.mounted && shown !== null
        ? createPortal(
            <div
              ref={list}
              id={id}
              role="menu"
              aria-label={label}
              className={styles.menu}
              data-state={presence.state}
              data-side={shown.side}
              data-align={shown.align}
              style={shown.style}
              onKeyDown={onKeyDown}
              onAnimationEnd={presence.onAnimationEnd}
            >
              {options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={option.value === value}
                  tabIndex={-1}
                  className={styles.item}
                  onClick={() => {
                    onChange(option.value)
                    close(true)
                  }}
                >
                  <span>{option.label}</span>
                  <span className={styles.code}>{option.short}</span>
                  <Icon name="selected" size="sm" className={styles.check} />
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  )
}
