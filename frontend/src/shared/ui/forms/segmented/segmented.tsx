import { clsx } from "clsx"
import { useId } from "react"
import { useInputModality, useSlidingIndicator } from "../../../motion"
import { Icon, type IconName } from "../../primitives/icon/icon"
import styles from "./segmented.module.css"

export type SegmentedTone = "danger" | "warning" | "success"

const TONE_CLASS: Readonly<Record<SegmentedTone, string | undefined>> = {
  danger: styles.danger,
  warning: styles.warning,
  success: styles.success,
}

export interface SegmentedOption<T extends string> {
  readonly value: T
  readonly label: string
  readonly icon?: IconName
  readonly tone?: SegmentedTone | undefined
  readonly short?: string
  readonly count?: string | undefined
}

export type SegmentedDisplay = "label" | "icon" | "short"

export type SegmentedLayout = "inline" | "wrap"

const LAYOUT_CLASS: Readonly<Record<SegmentedLayout, string | undefined>> = {
  inline: undefined,
  wrap: styles.wrap,
}

export interface SegmentedProps<T extends string> {
  readonly label: string
  readonly options: readonly SegmentedOption<T>[]
  readonly value: T
  readonly onChange: (value: T) => void
  readonly display?: SegmentedDisplay
  readonly layout?: SegmentedLayout
  readonly className?: string | undefined
}

interface OptionFaceProps {
  readonly label: string
  readonly icon: IconName | undefined
  readonly tone: SegmentedTone | undefined
  readonly short: string | undefined
  readonly count: string | undefined
  readonly display: SegmentedDisplay
}

function OptionFace({ label, icon, tone, short, count, display }: OptionFaceProps) {
  const glyph =
    icon === undefined ? null : (
      <Icon name={icon} size="sm" className={tone === undefined ? undefined : TONE_CLASS[tone]} />
    )
  if (display === "label")
    return (
      <>
        {glyph}
        <span>{label}</span>
        {count === undefined ? null : <span className={styles.count}>{count}</span>}
      </>
    )
  return (
    <>
      {display === "icon" ? glyph : <span aria-hidden="true">{short ?? label}</span>}
      <span className="visually-hidden">{label}</span>
    </>
  )
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  display = "label",
  layout = "inline",
  className,
}: SegmentedProps<T>) {
  const name = useId()
  const modality = useInputModality()
  const { listRef, indicatorRef, itemRef } = useSlidingIndicator<HTMLFieldSetElement>(value, {
    instant: modality.instant,
    radiusToken: "--radius-md",
    block: true,
  })
  const group = (
    <fieldset
      ref={listRef}
      className={clsx(styles.segmented, LAYOUT_CLASS[layout], className)}
      onKeyDown={modality.onKeyDown}
      onPointerDown={modality.onPointerDown}
    >
      <legend className="visually-hidden">{label}</legend>
      <span className={styles.lift} aria-hidden="true">
        <span ref={indicatorRef} className={styles.indicator} />
      </span>
      {options.map((option) => (
        <label
          key={option.value}
          ref={itemRef(option.value)}
          className={styles.option}
          data-checked={option.value === value}
          title={display === "label" ? undefined : option.label}
        >
          <input
            className={styles.input}
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          <OptionFace
            label={option.label}
            icon={option.icon}
            tone={option.tone}
            short={option.short}
            count={option.count}
            display={display}
          />
        </label>
      ))}
    </fieldset>
  )
  return layout === "wrap" ? <div className={styles.frame}>{group}</div> : group
}
